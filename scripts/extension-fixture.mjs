// A short-lived HTTPS store for the standalone Chromium extension check.
// Extension worker fetches can bypass Playwright's page routing. Resolve the
// reserved test hostname to loopback and trust only this temporary key.
import { execFileSync } from 'node:child_process'
import { createHash, X509Certificate } from 'node:crypto'
import { once } from 'node:events'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export async function storeFixture() {
  const host = 'store.example.test'
  const data = await readFile('dist/icon-192.png')
  const dir = await mkdtemp(join(tmpdir(), 'drapefree-test-'))
  const requests = []
  try {
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'ec',
        '-pkeyopt',
        'ec_paramgen_curve:prime256v1',
        '-nodes',
        '-days',
        '1',
        '-subj',
        `/CN=${host}`,
        '-addext',
        `subjectAltName=DNS:${host}`,
        '-keyout',
        'key.pem',
        '-out',
        'cert.pem',
      ],
      { cwd: dir, stdio: 'pipe' },
    )
    const key = await readFile(join(dir, 'key.pem'))
    const cert = await readFile(join(dir, 'cert.pem'))
    const spki = new X509Certificate(cert).publicKey.export({ format: 'der', type: 'spki' })
    const hash = createHash('sha256').update(spki).digest('base64')
    const service = createServer({ key, cert }, (req, res) => {
      if (req.url !== '/garment.png') {
        res.writeHead(404).end()
        return
      }
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
      res.setHeader('Access-Control-Allow-Private-Network', 'true')
      if (req.method === 'OPTIONS') {
        res.writeHead(204).end()
        return
      }
      requests.push(req.headers)
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': data.length }).end(data)
    })
    service.listen(0, '127.0.0.1')
    await once(service, 'listening')
    return {
      service,
      cert,
      requests,
      url: `https://${host}:${service.address().port}/garment.png`,
      args: [`--host-resolver-rules=MAP ${host} 127.0.0.1`, `--ignore-certificate-errors-spki-list=${hash}`],
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
