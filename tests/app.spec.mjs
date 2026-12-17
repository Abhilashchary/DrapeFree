import { expect, test } from '@playwright/test'
import { reloadWithoutServer } from './offline.mjs'
import { readFile } from 'node:fs/promises'
const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const list = []
  errors.set(page, list)
  page.on('pageerror', (e) => list.push(e.message))
  page.on('request', (req) => {
    if (
      /^https?:/.test(req.url()) &&
      !['http://127.0.0.1:4173', 'http://127.0.0.1:4187'].includes(new URL(req.url()).origin)
    )
      list.push(req.url())
  })
})
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([])
})
async function boot(page) {
  await page.goto('/')
  await expect(page.locator('#rack button')).toHaveCount(9)
}
const pixels = (page) => page.locator('#preview').evaluate((c) => c.toDataURL())
async function upload(page) {
  await page.click('#add')
  await page.setInputFiles('#pieceFile', {
    name: 'Summer kurti.png',
    mimeType: 'image/png',
    buffer: await readFile('dist/icon-192.png'),
  })
  await expect(page.locator('#kind')).toHaveValue('Dress')
  await expect(page.locator('#importPiece')).toBeEnabled()
  await page.click('#importPiece')
  await expect(page.locator('#layers')).toContainText('Summer kurti')
}
test('layout and interactive fitting across widths', async ({ page }) => {
  await boot(page)
  for (const width of [1280, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  const initial = await pixels(page)
  await page.click('#before')
  expect((await pixels(page)) === initial).toBeFalsy()
  await page.click('#before')
  expect((await pixels(page)) === initial).toBeTruthy()
  await page.locator('#rack button').nth(1).click()
  await expect(page.locator('#layers')).toContainText('Linen shirt')
  expect((await pixels(page)) === initial).toBeFalsy()
  await page.fill('#scale', '150')
  await expect(page.locator('#scaleValue')).toHaveText('150%')
  await page.click('#reset')
  await expect(page.locator('#scale')).toHaveValue('100')
  await page.locator('#preview').scrollIntoViewIfNeeded()
  const box = await page.locator('#preview').boundingBox()
  await page.mouse.move(box.x + 100, box.y + 150)
  await page.mouse.down()
  await page.mouse.move(box.x + 135, box.y + 165)
  await page.mouse.up()
  await expect(page.locator('#x')).not.toHaveValue('0')
  await page.click('#theme')
  await expect(page.locator('html')).toHaveClass('dark')
  const pending = page.waitForEvent('download')
  await page.click('#download')
  const file = await pending
  expect(file.suggestedFilename()).toMatch(/\.png$/)
  expect((await readFile(await file.path())).length).toBeGreaterThan(1024)
})
test('valid image, backup, delete, restore, plan, compare and clear', async ({ page }) => {
  await boot(page)
  await upload(page)
  await page.click('#save')
  await page.fill('#lookName', 'Saturday')
  await page.fill('#day', '2027-01-02')
  await page.click('#saveLook')
  await expect(page.locator('#toast')).toContainText('Outfit saved')
  await page.reload()
  await expect(page.locator('#rack button')).toHaveCount(10)
  await page.click('#save')
  await page.click('#saveLook')
  await expect(page.locator('#toast')).toContainText('Outfit saved')
  await page.click('[data-page=closet]')
  await expect(page.locator('#looks input')).toHaveCount(2)
  await page.locator('#looks input').first().check()
  await page.locator('#looks input').last().check()
  await page.click('#compare')
  await expect(page.locator('#pair canvas')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await page.fill('#search', 'kurti')
  await expect(page.locator('#library .card')).toHaveCount(1)
  const pending = page.waitForEvent('download')
  await page.click('#export')
  const path = await (await pending).path()
  page.on('dialog', (d) => d.accept())
  await page.click('#library .link')
  await expect(page.locator('#library .card')).toHaveCount(0)
  await page.setInputFiles('#backupFile', path)
  await expect(page.locator('#library .card')).toHaveCount(1)
  await expect(page.locator('#looks')).toContainText('Saturday')
  await page.click('#settings')
  await page.click('#erase')
  await expect(page.locator('#rack button')).toHaveCount(9)
  await page.click('[data-page=closet]')
  await expect(page.locator('#looks input')).toHaveCount(0)
})
test('stylist suggestions change with season and apply as layers', async ({ page }) => {
  await boot(page)
  await page.click('[data-page=stylist]')
  await page.selectOption('#season', 'Cool')
  await expect(page.locator('#ideas')).toContainText('Chore jacket')
  await page.locator('#ideas button').first().click()
  await expect(page.locator('#layers')).toContainText('Chore jacket')
})
test('invalid image, oversized input and broken backup leave selection intact', async ({ page }) => {
  await boot(page)
  await page.click('#add')
  for (const [buffer, feedback] of [
    [Buffer.from('xxx'), /valid still/],
    [Buffer.alloc(12 * 1024 ** 2 + 1), /12 MiB/],
  ]) {
    await page.setInputFiles('#pieceFile', { name: 'bad.png', mimeType: 'image/png', buffer })
    await expect(page.locator('#fileError')).toHaveText(feedback)
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('#layers')).toContainText('Breton knit')
  await page.click('[data-page=closet]')
  await page.setInputFiles('#backupFile', {
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":1}'),
  })
  await expect(page.locator('#toast')).toContainText('Could not restore')
})
for (const [name, msg] of [
  ['NotAllowedError', 'denied'],
  ['NotFoundError', 'No matching'],
  ['unsupported', 'unavailable'],
]) {
  test(`camera ${name}`, async ({ page }) => {
    await page.addInitScript(
      (n) =>
        Object.defineProperty(navigator, 'mediaDevices', {
          value:
            n === 'unsupported'
              ? undefined
              : {
                  getUserMedia: async () => {
                    throw new DOMException('Camera', n)
                  },
                },
        }),
      name,
    )
    await boot(page)
    await page.click('#camera')
    await expect(page.locator('#toast')).toContainText(msg)
    await expect(page.locator('#tracking')).toContainText('Sample model')
  })
}
test('no acceleration or worker, constrained device uses Lite and manual placement', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'deviceMemory', { value: 1 })
    Object.defineProperty(window, 'Worker', { value: undefined })
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  })
  await boot(page)
  await page.click('#settings')
  await expect(page.locator('#hardware')).toContainText('Lite active')
  await page.keyboard.press('Escape')
  await page.setInputFiles('#photoFile', 'dist/icon-192.png')
  await expect(page.locator('#tracking')).toHaveText('Manual fit')
  await expect(page.locator('#toast')).toContainText('tracking unavailable')
})
test('offline reload keeps imports and local fitting available', async ({ page }) => {
  await reloadWithoutServer(page, upload)
  await expect(page.locator('#rack')).toContainText('Summer kurti')
  await page.locator('#rack button').first().click()
  await expect(page.locator('#layers')).toContainText('Summer kurti')
})
test('interrupted pose download leaves manual fitting available', async ({ page }) => {
  await page.route('**/vendor/pose.task', (route) => route.abort())
  await boot(page)
  await page.setInputFiles('#photoFile', 'dist/icon-192.png')
  await expect(page.locator('#tracking')).toHaveText('Manual fit', { timeout: 35000 })
  await expect(page.locator('#layers')).toContainText('Breton knit')
})
test('synthetic stream switches facing, records, and releases on tab change', async ({ page }) => {
  await page.addInitScript(() => {
    window.tracks = []
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async (constraints) => {
          const c = document.createElement('canvas')
          c.width = 480
          c.height = 640
          const ctx = c.getContext('2d')
          const timer = setInterval(() => {
            ctx.fillStyle = 'rgb(20,100,150)'
            ctx.fillRect(0, 0, 480, 640)
            ctx.fillText(String(Date.now()), 25, 25)
          }, 40)
          const s = c.captureStream(24)
          const track = s.getVideoTracks()[0]
          const stop = track.stop.bind(track)
          track.stop = () => {
            clearInterval(timer)
            stop()
          }
          window.tracks.push({ track, facing: constraints.video.facingMode })
          return s
        },
      },
    })
  })
  await boot(page)
  await page.click('#settings')
  await page.uncheck('#follow')
  await page.keyboard.press('Escape')
  await page.click('#camera')
  await expect(page.locator('#camera')).toHaveText('Stop camera')
  await page.click('#swap')
  await expect(page.locator('#camera')).toHaveText('Stop camera')
  expect(await page.evaluate(() => window.tracks.map((v) => v.track.readyState))).toEqual(['ended', 'live'])
  expect(await page.evaluate(() => window.tracks[1].facing.exact)).toEqual('environment')
  await page.click('#record')
  await page.waitForTimeout(1250)
  const pending = page.waitForEvent('download')
  await page.click('#record')
  const download = await pending
  const bytes = await readFile(await download.path())
  expect(bytes.length).toBeGreaterThan(500)
  if (download.suggestedFilename().endsWith('.avi')) {
    expect(bytes.toString('ascii', 0, 4)).toBe('RIFF')
    expect(bytes.readUInt32LE(4)).toBe(bytes.length - 8)
    await download.saveAs('.cache/recording.avi')
  }
  await page.click('[data-page=closet]')
  expect(await page.evaluate(() => window.tracks[1].track.readyState)).toEqual('ended')
})

test('extension handoff validates the token and requires confirmation', async ({ page }) => {
  const token = 'ff6b9c21-ee65-49ea-bddd-fc6671d3671c'
  await page.goto(`/#import=${token}`)
  await expect(page.locator('#rack button')).toHaveCount(9)
  const data = (await readFile('dist/icon-192.png')).toString('base64')
  await page.evaluate(
    ({ token, data }) => {
      window.postMessage({ drapefree: 'unrelated', data, type: 'image/png' }, location.origin)
      window.postMessage({ drapefree: token, data, type: 'image/png' }, location.origin)
    },
    { token, data },
  )
  await expect(page.locator('#importer')).toBeVisible()
  await expect(page.locator('#pieceName')).toHaveValue('Imported garment')
  await expect(page.locator('#rack button')).toHaveCount(9)
  await page.click('#importPiece')
  await expect(page.locator('#rack button')).toHaveCount(10)
  await expect(page.locator('#layers')).toContainText('Imported garment')
  expect(new URL(page.url()).hash).toBe('')
})
test('public app has no generation endpoint, manual comparison works', async ({ page }) => {
  await boot(page)
  await page.click('#settings')
  await page.uncheck('#follow')
  await page.keyboard.press('Escape')
  await expect(page.locator('#prefs')).toBeHidden()
  await expect(page.locator('#follow')).not.toBeChecked()
  const choosing = page.waitForEvent('filechooser')
  await page.click('#photo')
  const chooser = await choosing
  expect(await chooser.element().getAttribute('id')).toBe('photoFile')
  await chooser.setFiles('dist/icon-192.png')
  await expect(page.locator('#tracking')).toHaveText('Manual fit', { timeout: 25000 })
  await page.click('#studio')
  await expect(page.locator('#generate')).toBeHidden()
  await page.setInputFiles('#result', 'dist/icon-512.png')
  await expect(page.locator('#stills img')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(page.locator('#stills img')).toHaveCount(0)
})

test('late permission after cancellation immediately releases the camera', async ({ page }) => {
  await page.addInitScript(() => {
    window.permissionRequests = 0
    window.releasedTracks = 0
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia() {
          window.permissionRequests++
          return new Promise((resolve) => {
            window.grant = () => resolve({ getTracks: () => [{ stop: () => window.releasedTracks++ }] })
          })
        },
      },
    })
  })
  await boot(page)
  expect(await page.evaluate(() => window.permissionRequests)).toBe(0)
  await page.click('#camera')
  await expect(page.locator('#camera')).toHaveText('Cancel')
  await page.click('#camera')
  await page.evaluate(() => window.grant())
  await expect.poll(() => page.evaluate(() => window.releasedTracks)).toBe(1)
  await expect(page.locator('#camera')).toHaveText('Start camera')
  await expect(page.locator('#record')).toBeHidden()
  await expect(page.locator('#tracking')).toHaveText('Sample model')
})

test('blocked storage still permits a portable session backup', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
    })
  })
  await boot(page)
  await upload(page)
  await expect(page.locator('#toast')).toContainText('Changes are temporary')
  await page.click('[data-page=closet]')
  const pending = page.waitForEvent('download')
  await page.click('#export')
  const file = await pending
  const data = JSON.parse(await readFile(await file.path(), 'utf8'))
  expect(data.items[0].name).toBe('Summer kurti')
  expect(data.items[0].data).toMatch(/^data:image\/png;base64,/)
  await page.reload()
  await expect(page.locator('#rack button')).toHaveCount(9)
})

test('keyboard controls and accessible names work without native full screen', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined })
  })
  await boot(page)
  for (const button of await page.locator('button:visible').all()) {
    await expect(button).toHaveAccessibleName(/\S/)
  }
  await page.getByRole('button', { name: 'Toggle full screen' }).press('Enter')
  await expect(page.locator('#stage')).toHaveClass(/large/)
  await page.keyboard.press('Escape')
  await expect(page.locator('#stage')).not.toHaveClass(/large/)
  await page.getByRole('button', { name: 'Settings' }).press('Enter')
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await expect(settings).toBeVisible()
  await settings.getByRole('checkbox', { name: 'Follow body landmarks' }).press('Space')
  await expect(page.locator('#follow')).not.toBeChecked()
  await page.keyboard.press('Escape')
  await expect(settings).toBeHidden()
})

test('garment touch-up erases, restores, undoes and exports corrected pixels', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await boot(page)
  await page.click('#add')
  await page.setInputFiles('#pieceFile', 'dist/icon-192.png')
  await expect(page.locator('#importPiece')).toBeEnabled()
  await page.fill('#threshold', '0')
  await page.click('#touchup summary')
  const image = page.locator('#processed')
  await expect(image).toHaveAttribute('tabindex', '0')
  const alpha = () => image.evaluate((c) => c.getContext('2d').getImageData(96, 96, 1, 1).data[3])
  expect(await alpha()).toBe(255)
  await image.click()
  expect(await alpha()).toBe(0)
  await page.click('#undoBrush')
  expect(await alpha()).toBe(255)
  await image.press('Space')
  expect(await alpha()).toBe(0)
  await page.selectOption('#brushMode', 'Restore')
  await image.click()
  expect(await alpha()).toBe(255)
  await page.click('#clearBrush')
  await page.selectOption('#brushMode', 'Erase')
  await image.click()
  await page.click('#importPiece')
  await expect(page.locator('#layers')).toContainText('icon-192')
  const saved = await page
    .locator('#rack button img')
    .first()
    .evaluate(async (img) => {
      await img.decode()
      const c = document.createElement('canvas')
      c.width = c.height = 192
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0)
      return [ctx.getImageData(96, 96, 1, 1).data[3], ctx.getImageData(20, 20, 1, 1).data[3]]
    })
  expect(saved).toEqual([0, 255])
})
