import assert from 'node:assert/strict'
import test from 'node:test'
import {
  classify,
  deviceMode,
  empty,
  fit,
  validate,
  recommend,
  wear,
  starter,
  smooth,
  cameraError,
} from '../dist/js/core.js'
import { cutout, dimensions } from '../dist/js/files.js'
import { anchors } from '../dist/js/render.js'
import { publicImage } from '../extension/import.js'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
test('layers replace conflicting slots and preserve coat', () => {
  const dress = starter[2],
    bottom = starter[3],
    jacket = starter[5]
  let list = []
  for (const item of [jacket, bottom, starter[0], starter[1]]) list = wear(list, item, starter)
  assert.deepEqual(
    list.map((p) => p.id),
    ['denim', 'linen', 'jacket'],
  )
  assert.deepEqual(
    wear(list, dress, starter).map((p) => p.id),
    ['kurta', 'jacket'],
  )
  assert.deepEqual(
    wear(wear(list, dress, starter), bottom, starter).map((p) => p.id),
    ['denim', 'jacket'],
  )
})
test('Indian garments and casual types can be tagged by filename', () => {
  assert.deepEqual(
    ['kurti', 'kurta', 'Lehenga', 'sherwani', 'green-shirt', 'jeans', 'blazer'].map(classify),
    ['Dress', 'Dress', 'Bottom', 'Dress', 'Top', 'Bottom', 'Outerwear'],
  )
})
test('portable backups reject links, unknown layers, duplicates and invalid transformations', () => {
  const p = { ...starter[0], id: 'user-11111111-2222-3333-4444-555555555555' }
  assert.throws(() => validate({ ...empty(), items: [p] }))
  p.data = 'data:image/png;base64,YQ=='
  assert.throws(() => validate({ ...empty(), items: [p, p] }))
  for (const bad of [{ id: 'ghost' }, { scale: 0 }, { hue: 181 }, { x: Infinity }, { y: null }]) {
    assert.throws(() =>
      validate({
        ...empty(),
        looks: [{ name: 'test', day: '', layers: [{ ...fit, id: 'breton', ...bad }] }],
      }),
    )
  }
  assert.equal(validate(empty()).version, 1)
})
test('local recommendations use occasion, palette and seasonal layering', () => {
  const warm = recommend(starter, 'Festive', 'Warm', 'Colorful')
  const cold = recommend(starter, 'Work', 'Cool', 'Muted')
  assert.ok(cold.every((s) => s.items.some((p) => p.kind === 'Outerwear')))
  assert.ok(warm.every((s) => s.items.every((p) => p.kind !== 'Outerwear')))
  assert.notDeepEqual(warm[0], cold[0])
})
test('smoothing reduces jitter and releases discontinuities', () => {
  const a = [{ x: 0, y: 0 }],
    b = [{ x: 0.1, y: 0.2 }],
    c = [{ x: 0.8, y: 0.8 }]
  assert.equal(smooth(a, b, 0.5)[0].x, 0.05)
  assert.deepEqual(smooth(a, c, 0.5), c)
})
test('torso geometry responds to scale, tilt and translation', () => {
  const points = Array.from({ length: 33 }, () => ({ x: 0.4, y: 0.5, visibility: 1 }))
  points[11] = { x: 0.3, y: 0.2, visibility: 1 }
  points[12] = { x: 0.55, y: 0.22, visibility: 1 }
  const a = anchors(points, 1000, 1000, false)
  assert.ok(a.angle > 0 && a.span > 250 && a.span < 252 && a.x === 425)
  assert.equal(anchors([], 800, 1000, true).span, 200)
})
test('constrained devices select Lite, camera errors stay actionable', () => {
  assert.equal(deviceMode(12, 2), 'Lite')
  assert.equal(deviceMode(2, 12), 'Lite')
  assert.equal(deviceMode(8, 8), 'Balanced')
  assert.match(cameraError({ name: 'NotAllowedError' }), /denied/)
  assert.match(cameraError({ name: 'NotFoundError' }), /No matching/)
})
test('connected fill preserves isolated detail and rejects an empty cutout', () => {
  const pixels = new Uint8ClampedArray(12 * 12 * 4).fill(255)
  assert.throws(() => cutout(pixels.slice(), 12, 12, 30))
  for (let y = 2; y < 10; y++)
    for (let x = 2; x < 10; x++) if (x !== 6 || y !== 6) pixels[4 * (x + y * 12)] = 0
  const result = cutout(pixels, 12, 12, 30)
  assert.equal(result.width, 8)
  assert.equal(result.top, 2)
  assert.equal(pixels[3], 0)
  assert.equal(pixels[4 * (6 + 12 * 6) + 3], 255)
})
test('image headers fail closed for text and truncated inputs', async () => {
  assert.throws(() => dimensions(new TextEncoder().encode('<svg></svg>')))
  assert.throws(() => dimensions(new Uint8Array([255, 216])))
  assert.deepEqual(dimensions(await readFile('dist/icon-192.png')), [192, 192])
})
test('only public HTTPS images reach a credential-free CORS fetch', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.equal(options.credentials, 'omit')
    assert.equal(options.mode, 'cors')
    assert.equal(options.redirect, 'error')
    return new Response('image', { headers: { 'Content-Type': 'image/png' } })
  })
  for (const url of [
    'file:///test',
    'http://shop.test',
    'https://localhost/item',
    'https://127.0.0.1/',
    'https://a:b@shop.test/p',
  ])
    await assert.rejects(publicImage(url))
  assert.equal(mock.mock.calls.length, 0)
  assert.equal((await publicImage('https://shop.test/item')).data, btoa('image'))
  mock.mock.mockImplementation(
    async () => new Response('invalid', { headers: { 'Content-Type': 'text/html' } }),
  )
  await assert.rejects(publicImage('https://shop.test/item'))
})
test('worker cache contains matching digests for all offline assets', async () => {
  const js = await readFile('dist/sw.js', 'utf8')
  const entries = JSON.parse(js.match(/const entries\s*=\s*(\[.*\])/)[1])
  for (const path of ['./index.html', './js/pose.js', './vendor/pose.task', './style.css'])
    assert.ok(entries.some(([file]) => file === path))
  for (const [path, hash] of entries)
    assert.equal(
      createHash('sha256')
        .update(await readFile(`dist/${path}`))
        .digest('hex'),
      hash,
    )
})
test('experimental motion follows outward elbows and bounds prediction', async () => {
  const { sleeveAngle } = await import('../dist/js/render.js')
  const { project } = await import('../dist/js/core.js')
  const pose = Array.from({ length: 33 }, () => ({ x: 0.4, y: 0.4, visibility: 1 }))
  pose[12].x = 0.6
  pose[13].x = 0.2
  pose[14].x = 0.8
  assert.ok(sleeveAngle(pose, -1, 800, 1000, 0) > 1)
  assert.ok(sleeveAngle(pose, 1, 800, 1000, 0) < -1)
  pose[14].visibility = 0.03
  assert.equal(sleeveAngle(pose, 1, 800, 1000, 0), 0)
  const a = [{ x: 0, y: 0 }],
    b = [{ x: 0.04, y: 0 }]
  assert.ok(project(a, b, 100, 95)[0].x < 0.063)
  assert.equal(project(a, b, 100, 400), b)
})

test('extension binds a context click to one top-level loopback tab and consumes its token', async (t) => {
  const listeners = {}
  const listen = (name) => ({
    addListener(fn) {
      listeners[name] = fn
    },
  })
  const memory = {}
  let opened
  globalThis.chrome = {
    runtime: { onInstalled: listen('install'), onMessage: listen('message') },
    contextMenus: {
      onClicked: listen('click'),
      create(info) {
        assert.deepEqual(info.contexts, ['image'])
      },
    },
    tabs: {
      create({ url }) {
        opened = url
      },
    },
    storage: {
      session: {
        async get() {
          return { ...memory }
        },
        async set(item) {
          Object.assign(memory, item)
        },
        async remove(key) {
          delete memory[key]
        },
      },
    },
  }
  t.after(() => {
    delete globalThis.chrome
  })
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('sample', { headers: { 'Content-Type': 'image/png' } }),
  )
  await import('../extension/background.js')
  listeners.install()
  await listeners.click({ menuItemId: 'drapefree', srcUrl: 'https://shop.example/product.png' })
  assert.match(opened, /^http:\/\/127.0.0.1:4173\/#import=/)
  const token = memory.pending.token
  assert.equal(
    listeners.message({ token }, { frameId: 1, url: opened }, () => assert.fail()),
    undefined,
  )
  assert.equal(
    listeners.message({ token }, { frameId: 0, url: `${opened}x` }, () => assert.fail()),
    undefined,
  )
  const get = () => new Promise((ok) => listeners.message({ token }, { frameId: 0, url: opened }, ok))
  assert.deepEqual(await get(), { type: 'image/png', data: btoa('sample') })
  assert.deepEqual(await get(), { error: true })
  assert.equal(mock.mock.calls.length, 1)
})
