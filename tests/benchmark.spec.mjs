import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { test, expect } from '@playwright/test'

test('CPU pose, moving video, offline inference and draw latency', async ({ page, context, browserName }) => {
  test.setTimeout(120000)
  const image = await readFile('.cache/pose-sample.jpg')
  expect(createHash('sha256').update(image).digest('hex')).toBe(
    'c8a830ed683c0276d713dd5aeda28f415f10cd6291972084a40d0d8b934ed62b',
  )
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.locator('#offline')).toContainText('files ready', { timeout: 25000 })
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('#rack button')).toHaveCount(9)
  const start = Date.now()
  await page.setInputFiles('#photoFile', '.cache/pose-sample.jpg')
  await expect(page.locator('#tracking')).toHaveText('Pose detected', { timeout: 30000 })
  const first = Date.now() - start
  const result = await page.evaluate(async (input) => {
    const { Renderer } = await import('/js/render.js')
    const { starter, fit } = await import('/js/core.js')
    const img = new Image()
    img.src = `data:image/jpeg;base64,${input}`
    await img.decode()
    const video = document.createElement('canvas')
    video.width = 512
    video.height = 342
    const source = video.getContext('2d')
    const worker = new Worker('./js/pose.js')
    const measures = [],
      offsets = [],
      draw = []
    const canvas = document.createElement('canvas')
    canvas.width = 1000
    canvas.height = 667
    const renderer = new Renderer(canvas)
    await renderer.prepare(starter.slice(0, 1))
    let pts
    for (let i = 0; i < 15; i++) {
      source.clearRect(0, 0, 512, 342)
      source.drawImage(img, i * 2 - 14, 0, 512, 342)
      const frame = await createImageBitmap(video)
      const r = await new Promise((ok, fail) => {
        worker.onmessage = (e) => ok(e.data)
        worker.onerror = (e) => fail(e.message)
        worker.postMessage({ frame, time: performance.now(), live: true }, [frame])
      })
      if (r.error || r.points.length !== 33) throw Error(r.error || 'Lost pose')
      pts = r.points
      offsets.push(pts[11].x)
      measures.push(r.ms)
    }
    worker.terminate()
    for (let i = 0; i < 50; i++) {
      const t = performance.now()
      renderer.draw(img, false, false, pts, starter, [{ ...fit, id: 'breton', x: i % 3 }], true)
      // Force completion before recording time, including readback overhead.
      canvas.getContext('2d').getImageData(490, 315, 1, 1)
      draw.push(performance.now() - t)
    }
    function stats(xs) {
      const sorted = xs.slice().sort((a, b) => a - b)
      return {
        n: xs.length,
        median: sorted[Math.floor(xs.length * 0.5)],
        p95: sorted[Math.ceil(xs.length * 0.95) - 1],
      }
    }
    return {
      userAgent: navigator.userAgent,
      offset: offsets.at(-1) - offsets[0],
      coldVideo: measures[0],
      videoMS: stats(measures.slice(1)),
      renderMS: stats(draw),
    }
  }, image.toString('base64'))
  console.log(JSON.stringify({ browserName, firstPhotoMS: first, ...result }))
  expect(result.offset).toBeGreaterThan(0.02)
  expect(errors).toEqual([])
})
