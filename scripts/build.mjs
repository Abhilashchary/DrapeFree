import { createHash } from 'node:crypto'
import { readFile, writeFile, cp, rm, mkdir, readdir } from 'node:fs/promises'
import { deflateSync, crc32 } from 'node:zlib'

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const expected = '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'
const modelURL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
let model
try {
  model = await readFile('.cache/pose.task')
} catch (e) {
  if (e.code !== 'ENOENT') throw e
  console.log('Downloading Pose Landmarker Lite (5.8 MB)…')
  const r = await fetch(modelURL, { signal: AbortSignal.timeout(120000) })
  if (!r.ok) throw Error(`Model download failed: ${r.status}`)
  model = Buffer.from(await r.arrayBuffer())
}
if (digest(model) !== expected) throw Error('Wrong pose model SHA-256. Remove .cache/pose.task and rebuild.')
await writeFile('.cache/pose.task', model)
await rm('dist', { recursive: true, force: true })
await cp('static', 'dist', { recursive: true })
await mkdir('dist/js', { recursive: true })
for (const file of await readdir('src')) {
  if (file.endsWith('.ts'))
    await cp(`.cache/js/${file.replace('.ts', '.js')}`, `dist/js/${file.replace('.ts', '.js')}`)
}
const mp = 'node_modules/@mediapipe/tasks-vision/'
for (const file of [
  'vision_bundle.mjs',
  ...['js', 'wasm'].flatMap((ext) =>
    ['', 'nosimd_'].map((prefix) => `wasm/vision_wasm_${prefix}internal.${ext}`),
  ),
]) {
  await cp(mp + file, `dist/vendor/${file}`)
}
await cp('.cache/pose.task', 'dist/vendor/pose.task')
for (const name of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) await cp(name, `dist/${name}`)

// Rasterize the folded ribbon mark for install surfaces without an image library.
function u32(n) {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(n)
  return b
}
function chunk(type, bytes) {
  const data = Buffer.concat([Buffer.from(type), bytes])
  return Buffer.concat([u32(bytes.length), data, u32(crc32(data))])
}
for (const size of [192, 512]) {
  const data = Buffer.alloc(size * (3 * size + 1))
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = x / size - 0.47,
        dy = y / size - 0.5
      const ring = (dx >= 0 ? Math.hypot(dx, dy) : Math.abs(dy)) < 0.29 && dx > -0.21
      const cut = (dx >= 0 ? Math.hypot(dx, dy) : Math.abs(dy)) < 0.155 && dx > -0.075
      const color = ring && !cut ? (dx < -0.076 && dy < dx + 0.18 ? 'ffb490' : 'fff7e7') : 'b8422d'
      data.write(color, y * (3 * size + 1) + 1 + 3 * x, 3, 'hex')
    }
  await writeFile(
    `dist/icon-${size}.png`,
    Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', Buffer.concat([u32(size), u32(size), Buffer.from([8, 2, 0, 0, 0])])),
      chunk('IDAT', deflateSync(data)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  )
}
const names = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((d) => d.isFile())
  .map((d) => `${d.parentPath.replaceAll('\\', '/').replace(/^dist/, '.')}/${d.name}`)
  .sort()
const entries = []
for (const path of names) entries.push([path, digest(await readFile(`dist/${path}`))])
const code = await readFile('static/sw.js', 'utf8')
await writeFile(
  'dist/sw.js',
  code
    .replace('__VERSION__', digest(JSON.stringify(entries)).slice(0, 16))
    .replace('/*ASSETS*/[]', JSON.stringify(entries.filter(([p]) => p !== './sw.js'))),
)
console.log('Built', names.length, 'assets. Pose model SHA-256 verified.')
