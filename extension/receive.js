if (
  location.origin === 'http://127.0.0.1:4173' &&
  location.pathname === '/' &&
  /^#import=[a-f0-9-]{36}$/.test(location.hash)
) {
  const token = location.hash.slice(8)
  chrome.runtime
    .sendMessage({ token })
    .then((result) => {
      window.postMessage({ drapefree: token, ...result }, location.origin)
    })
    .catch(() => window.postMessage({ drapefree: token, error: true }, location.origin))
}
