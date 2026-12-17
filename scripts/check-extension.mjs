// Run with an isolated unpacked Chromium extension. The store response is a
// local fixture. Seed the same one-shot session entry as the native menu.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
const path = resolve('extension')
const server = spawn(process.execPath, ['scripts/serve.mjs'])
let context
try {
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Port 4173 unavailable')
    }),
  ])
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${path}`, `--load-extension=${path}`],
  })
  const worker =
    context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker', { timeout: 12000 }))
  assert.match(worker.url(), /^chrome-extension:/)
  const url = 'https://store.example.test/garment.png'
  const data = await readFile('dist/icon-192.png')
  let requested = false
  await context.route(url, async (route) => {
    requested = true
    assert.equal(route.request().headers().cookie, undefined)
    await route.fulfill({
      body: data,
      contentType: 'image/png',
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  })
  const token = crypto.randomUUID()
  await worker.evaluate(
    async ({ token, url }) => chrome.storage.session.set({ pending: { token, url, time: Date.now() } }),
    { token, url },
  )
  const page = await context.newPage()
  await page.goto(`http://127.0.0.1:4173/#import=${token}`)
  await page.locator('#importer').waitFor({ timeout: 14000 })
  await page.locator('#importPiece:enabled').waitFor()
  assert.ok(requested)
  assert.equal(await page.locator('#pieceName').inputValue(), 'Imported garment')
  await page.locator('#importPiece').click()
  await page.locator('#layers').getByText('Imported garment', { exact: true }).waitFor()
  assert.equal(
    await worker.evaluate(async () => !!(await chrome.storage.session.get('pending')).pending),
    false,
  )
  console.log('Passed: unpacked extension, public fixture, one-use handoff and confirmed import')
} finally {
  await context?.close()
  server.kill()
}
