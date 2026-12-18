import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, realpath, stat, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const maxBody = 32 * 1024
const limits = {
  name: 120, contact: 200, company: 200, product: 300, material: 300,
  dn: 50, pn: 50, quantity: 9, comment: 3000,
}
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.mp4': 'video/mp4',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
}

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(payload))
}

function validContact(value) {
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value)) return true
  const digits = value.replace(/\D/g, '').length
  return /^\+?[\d ().\u00a0-]+$/.test(value) && digits >= 7 && digits <= 15
}

function validate(input) {
  if (!input || input.consent !== true || !['ru', 'kk'].includes(input.locale)) return null
  if (input.website !== undefined && input.website !== '') return null

  const fields = { locale: input.locale, consent: true }
  for (const [key, limit] of Object.entries(limits)) {
    if (!Object.hasOwn(input, key)) continue
    if (typeof input[key] !== 'string') return null
    const value = input[key].trim()
    const invalid = key === 'comment' ? /[\0-\x08\x0b\x0c\x0e-\x1f\x7f]/ : /[\0-\x1f\x7f]/
    if (value.length > limit || invalid.test(value)) return null
    if (value) fields[key] = value
  }
  if (!fields.name || !fields.product || !fields.contact || !validContact(fields.contact)) return null
  if (fields.quantity && !/^[1-9]\d*$/.test(fields.quantity)) return null
  return fields
}

function makeLimiter() {
  const clients = new Map()
  let nextSweep = 0
  return address => {
    const now = Date.now()
    if (now >= nextSweep) {
      for (const [ip, entry] of clients) if (entry.until <= now) clients.delete(ip)
      nextSweep = now + 60_000
    }
    let entry = clients.get(address)
    if (!entry || entry.until <= now) {
      entry = { count: 0, until: now + 60_000 }
      clients.set(address, entry)
    }
    return ++entry.count <= 10 ? 0 : Math.ceil((entry.until - now) / 1000)
  }
}

async function receive(req, res, { requestsDir, dist, limit }) {
  function refuse(status, error) {
    res.setHeader('Connection', 'close')
    req.resume()
    json(res, status, { error })
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return refuse(405, 'method_not_allowed')
  }
  const wait = limit(req.socket.remoteAddress)
  if (wait) {
    res.setHeader('Retry-After', wait)
    return refuse(429, 'too_many_requests')
  }
  const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') return refuse(415, 'unsupported_media_type')
  if (Number(req.headers['content-length']) > maxBody) return refuse(413, 'body_too_large')

  let size = 0
  const chunks = []
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBody) return refuse(413, 'body_too_large')
    chunks.push(chunk)
  }
  let input
  try {
    input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  } catch {
    return json(res, 400, { error: 'invalid_json' })
  }
  const fields = validate(input)
  if (!fields) return json(res, 422, { error: 'invalid_request' })

  const id = randomUUID()
  const record = { id, createdAt: new Date().toISOString(), ...fields }
  await mkdir(requestsDir, { recursive: true, mode: 0o700 })
  const store = await realpath(requestsDir)
  if (within(dist, store)) return json(res, 500, { error: 'server_error' })
  await writeFile(join(store, id + '.json'), JSON.stringify(record, null, 2) + '\n', {
    flag: 'wx', mode: 0o600, flush: true,
  })
  json(res, 201, { id })
}

function within(parent, file) {
  const path = relative(parent, file)
  return path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path)
}

async function serve(req, res, dist, path) {
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  // Treat extensionless routes as SPA pages. Never serve dotfiles, Windows
  // alternate data streams or a symlink pointing outside the build directory.
  if (!path.startsWith('/') || /[\\:\x00-\x1f?*"<>|]/.test(path) ||
      path.split('/').some(part => part.startsWith('.') || /[. ]$/.test(part))) {
    return res.writeHead(404).end()
  }
  const file = extname(path) ? path : '/index.html'
  const type = mime[extname(file).toLowerCase()]
  if (!type) return res.writeHead(404).end()
  try {
    const target = await realpath(join(dist, file))
    if (!within(dist, target)) return res.writeHead(404).end()
    const stats = await stat(target)
    if (!stats.isFile()) return res.writeHead(404).end()
    res.writeHead(200, {
      'Content-Type': type, 'Content-Length': stats.size,
      'Cache-Control': file.endsWith('.html') ? 'no-cache' : 'public, max-age=3600',
    })
    if (req.method === 'HEAD') return res.end()
    await pipeline(createReadStream(target), res)
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EINVAL', 'ENAMETOOLONG'].includes(error.code) && !res.headersSent) {
      return res.writeHead(404).end()
    }
    throw error
  }
}

export function createAppServer({
  distDir = join(root, 'dist'),
  dataDir = process.env.DATA_DIR || join(root, 'data'),
} = {}) {
  const dist = resolve(distDir)
  const requestsDir = resolve(dataDir, 'requests')
  if (within(dist, requestsDir)) throw new Error('Store requests outside the public build directory.')
  const limit = makeLimiter()
  return createServer({ requestTimeout: 30_000, headersTimeout: 15_000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    let path
    try {
      path = decodeURIComponent(req.url.split('?')[0])
    } catch {
      return res.writeHead(400).end()
    }
    try {
      if (path === '/api/requests') await receive(req, res, { requestsDir, dist, limit })
      else if (path === '/api' || path.startsWith('/api/')) json(res, 404, { error: 'not_found' })
      else await serve(req, res, dist, path)
    } catch {
      if (res.headersSent || res.destroyed) return res.destroy()
      json(res, 500, { error: 'server_error' })
    }
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const host = process.env.HOST || '127.0.0.1'
  const port = Number(process.env.PORT || 4173)
  const server = createAppServer()
  server.listen(port, host, () => {
    console.log('AKO HOLDING http://' + host + ':' + server.address().port)
  })
}
