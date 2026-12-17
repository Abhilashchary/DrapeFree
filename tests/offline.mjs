import { expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

// Stop the origin completely. Browser-level offline emulation also blocks
// service-worker requests in some headless WebKit versions.
export async function reloadWithoutServer(page, prepare) {
  const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '4187' } })
  try {
    await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'exit').then(() => {
        throw Error('Port 4187 unavailable')
      }),
    ])
    await page.goto('http://127.0.0.1:4187/')
    await expect(page.locator('#rack button')).toHaveCount(9)
    if (prepare) await prepare(page)
    await expect(page.locator('#offline')).toContainText('files ready', { timeout: 35000 })
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await page.evaluate(() => {
      const worker = navigator.serviceWorker
      worker.dispatchEvent(
        new MessageEvent('message', { data: { progress: 100 }, source: worker.controller }),
      )
    })
    await expect(page.locator('#offline')).toContainText('files ready')
  } finally {
    if (server.exitCode === null) {
      const stopped = once(server, 'exit')
      server.kill()
      await stopped
    }
  }
  await expect(fetch('http://127.0.0.1:4187/')).rejects.toThrow()
  await page.reload()
}
