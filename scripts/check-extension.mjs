// Run with an isolated unpacked Chromium extension. The store response is a
// local fixture. Seed the same one-shot session entry as the native menu.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { storeFixture } from './extension-fixture.mjs'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'
const path = resolve('extension')
const { url, service, requests, args } = await storeFixture()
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
    args: [...args, `--disable-extensions-except=${path}`, `--load-extension=${path}`],
  })
  const isImporter = (worker) =>
    worker.url().startsWith('chrome-extension://') && new URL(worker.url()).pathname === '/background.js'
  const worker =
    context.serviceWorkers().find(isImporter) ??
    (await context.waitForEvent('serviceworker', { predicate: isImporter, timeout: 12000 }))
  // Playwright exposes the service worker while its global scope is still
  // initializing. Even timers can be unavailable inside it at this point.
  let name
  const deadline = Date.now() + 10000
  while (!name && Date.now() < deadline) {
    await delay(100)
    name = await worker.evaluate(() =>
      globalThis.chrome?.storage?.session ? globalThis.chrome.runtime.getManifest().name : undefined,
    )
  }
  assert.equal(name, 'DrapeFree · Send to fitting room')
  const token = crypto.randomUUID()
  await worker.evaluate(
    async ({ token, url }) => chrome.storage.session.set({ pending: { token, url, time: Date.now() } }),
    { token, url },
  )
  const page = await context.newPage()
  await page.addInitScript(() => {
    window.handoff = 'no receiver message'
    window.addEventListener('message', (event) => {
      if (event.data?.drapefree) window.handoff = event.data.error ? 'import error' : 'image data'
    })
  })
  await page.goto(`http://127.0.0.1:4173/#import=${token}`)
  try {
    await page.locator('#importer').waitFor({ timeout: 25000 })
  } catch (error) {
    console.log({
      requestCount: requests.length,
      receiver: await page.evaluate(() => window.handoff),
      pending: await worker.evaluate(async () => !!(await chrome.storage.session.get('pending')).pending),
      notice: await page.locator('#toast').textContent(),
    })
    throw error
  }
  await page.locator('#importPiece:enabled').waitFor()
  assert.equal(requests.length, 1)
  assert.equal(requests[0].cookie, undefined)
  assert.equal(requests[0].referer, undefined)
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
  service.close()
}
