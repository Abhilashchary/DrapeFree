import { destination, publicImage } from './import.js'
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'drapefree',
    title: 'Try on with DrapeFree',
    contexts: ['image'],
    documentUrlPatterns: ['https://*/*'],
  })
})
chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== 'drapefree' || !info.srcUrl) return
  const token = crypto.randomUUID()
  // One short-lived handoff. Opening another replaces the previous one.
  await chrome.storage.session.set({ pending: { token, url: info.srcUrl, time: Date.now() } })
  await chrome.tabs.create({ url: `${destination}#import=${token}` })
})
chrome.runtime.onMessage.addListener(({ token }, sender, send) => {
  if (!token || sender.frameId !== 0 || sender.url !== `${destination}#import=${token}`) return
  async function handle() {
    const { pending } = await chrome.storage.session.get('pending')
    if (!pending || pending.token !== token) throw Error('Missing import')
    await chrome.storage.session.remove('pending')
    if (Date.now() - pending.time > 60000) throw Error('Expired import')
    return publicImage(pending.url)
  }
  handle()
    .then(send)
    .catch(() => send({ error: true }))
  return true
})
