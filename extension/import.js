export const destination = 'http://127.0.0.1:4173/'
export async function publicImage(input) {
  const url = new URL(input)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.hostname === 'localhost' ||
    url.hostname.startsWith('[') ||
    /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)
  )
    throw Error('Select a public HTTPS product image.')
  const res = await fetch(url, {
    mode: 'cors',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(20000),
  })
  const type = res.headers.get('Content-Type')?.split(';')[0]
  const limit = 12 * 1024 ** 2
  if (
    !res.ok ||
    !res.body ||
    !['image/jpeg', 'image/webp', 'image/png'].includes(type) ||
    Number(res.headers.get('Content-Length')) > limit
  )
    throw Error('The store does not allow direct import.')
  const reader = res.body.getReader()
  const chunks = []
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.length
    if (length > limit) {
      await reader.cancel()
      throw Error('File exceeds 12 MiB.')
    }
    chunks.push(value)
  }
  const buffer = new Uint8Array(await new Blob(chunks).arrayBuffer())
  const parts = []
  for (let i = 0; i < buffer.length; i += 24576)
    parts.push(btoa(String.fromCharCode(...buffer.subarray(i, i + 24576))))
  return { data: parts.join(''), type }
}
