import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { createAppServer } from './server.mjs'

export default defineConfig({
  base: './',
  esbuild: { jsx: 'automatic' },
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**'] },
  },
  plugins: [{
    name: 'ako-local-api',
    configureServer(vite) {
      const api = createAppServer({ distDir: resolve('dist'), dataDir: resolve(process.env.DATA_DIR || 'data') })
      vite.middlewares.use((req, res, next) => {
        if (req.url.startsWith('/api/')) api.emit('request', req, res)
        else next()
      })
    },
  }],
})
