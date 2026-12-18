import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createAppServer } from '../server.mjs'

const sample = {
  name: '  Тест  ', contact: 'example@example.org', product: 'Кран шаровой',
  quantity: '2', locale: 'ru', consent: true, website: '',
}

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'ako-http-'))
  const distDir = join(dir, 'dist')
  const dataDir = join(dir, 'data')
  const server = createAppServer({ distDir, dataDir })
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await rm(dir, { force: true, recursive: true })
  })
  await mkdir(distDir)
  await writeFile(join(distDir, 'index.html'), '<h1>AKO</h1>')
  await writeFile(join(distDir, 'main.js'), 'void 0')
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const request = (path, options) => fetch('http://127.0.0.1:' + server.address().port + path, options)
  const post = (payload, type = 'application/json; charset=utf-8') => request('/api/requests', {
    method: 'POST', headers: { 'Content-Type': type },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
  })
  return { distDir, dataDir, request, post }
}

test('serves the build, preserves direct SPA links and keeps assets separate', async t => {
  const { request } = await fixture(t)
  assert.equal(await (await request('/')).text(), '<h1>AKO</h1>')
  assert.equal(await (await request('/catalog/ball?filter=1')).text(), '<h1>AKO</h1>')
  const head = await request('/main.js', { method: 'HEAD' })
  assert.match(head.headers.get('Content-Type'), /javascript/)
  assert.equal(head.headers.get('Content-Length'), '6')
  assert.equal(await head.text(), '')
  assert.equal((await request('/unknown.js')).status, 404)
  assert.equal((await request('/api/unknown')).status, 404)
  assert.equal((await request('/api/requests')).status, 405)
  assert.equal((await request('/main.js', { method: 'POST' })).status, 405)
  assert.equal((await request('/%xx')).status, 400)
})

test('simultaneous submissions get separate records without exposing private data', async t => {
  const { post, request, dataDir, distDir } = await fixture(t)
  const responses = await Promise.all([
    post({ ...sample, untrusted: 'ignore' }),
    post({ ...sample, locale: 'kk', contact: '+7 (000) 000-00-00', comment: 'бір\nекі' }),
  ])
  const ids = []
  for (const response of responses) {
    assert.equal(response.status, 201)
    const body = await response.json()
    assert.deepEqual(Object.keys(body), ['id'])
    assert.match(body.id, /^[a-f0-9-]{36}$/)
    ids.push(body.id)
  }
  const files = ids.map(id => id + '.json')
  const records = join(dataDir, 'requests')
  assert.deepEqual((await readdir(records)).sort(), [...files].sort())
  const [ru, kk] = await Promise.all(files.map(async file => JSON.parse(await readFile(join(records, file)))))
  assert.equal(ru.name, 'Тест')
  assert.equal(ru.id, ids[0])
  assert.ok(Date.parse(ru.createdAt))
  assert.equal(ru.untrusted, undefined)
  assert.equal(ru.website, undefined)
  assert.equal(kk.locale, 'kk')
  assert.equal(kk.comment, 'бір\nекі')
  await symlink(records, join(distDir, 'shortcut'), 'junction')
  for (const prefix of ['/data/requests/', '/..%2fdata/requests/', '/..%5cdata/requests/', '/shortcut/']) {
    assert.equal((await request(prefix + files[0])).status, 404)
  }
})

test('validates required fields, consent, honeypot and limits before writing', async t => {
  const { post, dataDir } = await fixture(t)
  const invalid = [
    { product: ' ' }, { consent: 'true' }, { name: 3 }, { locale: 'en' },
    { contact: 'oops' }, { website: 'spam' }, { comment: 'x'.repeat(3001) },
    { quantity: '0' }, { quantity: '-1' }, { dn: {} },
  ]
  for (const patch of invalid) {
    const res = await post({ ...sample, ...patch })
    assert.equal(res.status, 422)
    assert.deepEqual(await res.json(), { error: 'invalid_request' })
  }
  const blocked = await post(sample)
  assert.equal(blocked.status, 429)
  assert.ok(Number(blocked.headers.get('Retry-After')) > 0)
  await assert.rejects(readdir(dataDir), { code: 'ENOENT' })
})

test('rejects the wrong media type, malformed JSON and oversized fixed or streamed bodies', async t => {
  const { post, request } = await fixture(t)
  assert.equal((await post(sample, 'text/plain')).status, 415)
  assert.equal((await post('{')).status, 400)
  assert.equal((await post('x'.repeat(32769))).status, 413)
  const streamed = await request('/api/requests', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, duplex: 'half',
    body: (async function * () { yield 'x'.repeat(16384); yield 'x'.repeat(16385) })(),
  })
  assert.equal(streamed.status, 413)
})

test('fails closed on unsafe storage configuration and write errors', async t => {
  const { post, distDir, dataDir } = await fixture(t)
  assert.throws(() => createAppServer({ distDir, dataDir: distDir }), /outside/)
  await writeFile(dataDir, 'file in place of directory')
  const response = await post(sample)
  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), { error: 'server_error' })
})

test('a storage junction pointing to public files cannot publish a submission', async t => {
  const { post, distDir, dataDir } = await fixture(t)
  await symlink(distDir, dataDir, 'junction')
  assert.equal((await post(sample)).status, 500)
  assert.deepEqual(await readdir(join(distDir, 'requests')), [])
})
