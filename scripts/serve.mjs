import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const port = Number(process.env.PORT || 4173)
const types = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.wasm': 'application/wasm',
  '.html': 'text/html',
  '.css': 'text/css',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.md': 'text/plain',
}
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (
    ![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host) ||
    req.method !== 'GET' ||
    !/^\/[a-zA-Z0-9._/-]*$/.test(path) ||
    path.includes('..')
  ) {
    res.writeHead(403).end()
    return
  }
  const file = `dist${path === '/' ? '/index.html' : path}`
  try {
    const bytes = await readFile(file)
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Content-Length': bytes.length,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
      'Permissions-Policy': 'camera=(self), microphone=()',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
    })
    res.end(bytes)
  } catch {
    res.writeHead(404).end()
  }
}).listen(port, '127.0.0.1', () => console.log(`DrapeFree at http://127.0.0.1:${port}`))
