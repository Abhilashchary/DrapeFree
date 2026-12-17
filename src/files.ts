import { type Closet, empty, validate } from './core.js'

export function dimensions(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const tag = (i: number, len: number) => String.fromCharCode(...bytes.slice(i, i + len))
  if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && tag(12, 4) === 'IHDR')
    return [view.getUint32(16), view.getUint32(20)]
  if (tag(0, 4) === 'RIFF' && tag(8, 4) === 'WEBP') {
    const type = tag(12, 4)
    if (type === 'VP8X' && !(bytes[20] & 2))
      return [1 + (view.getUint32(24, true) & 0xffffff), 1 + (view.getUint32(27, true) & 0xffffff)]
    if (type === 'VP8L' && bytes[20] === 0x2f)
      return [1 + (view.getUint16(21, true) & 16383), 1 + ((view.getUint32(21, true) >>> 14) & 16383)]
    if (type === 'VP8 ') return [view.getUint16(26, true) & 16383, view.getUint16(28, true) & 16383]
  }
  if (view.getUint16(0) === 0xffd8) {
    for (let i = 2; i + 9 < bytes.length; ) {
      if (bytes[i] !== 255) break
      if (bytes[i + 1] === 255) {
        i++
        continue
      }
      const mark = bytes[i + 1],
        size = view.getUint16(i + 2)
      if (size < 2 || mark === 218) break
      if ([192, 193, 194].includes(mark)) return [view.getUint16(i + 7), view.getUint16(i + 5)]
      i += 2 + size
    }
  }
  throw Error('Unsupported image')
}
export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export function context(c: HTMLCanvasElement) {
  const ctx = c.getContext('2d')
  if (!ctx) throw Error('Canvas unavailable. Free some memory and try again.')
  return ctx
}
export async function decode(file: Blob, max: number) {
  if (!file.size || file.size > 12 * 1024 * 1024) throw Error('Choose an image under 12 MiB.')
  let w: number, h: number
  try {
    ;[w, h] = dimensions(new Uint8Array(await file.arrayBuffer()))
  } catch {
    throw Error('Choose a valid still JPG, PNG or WebP image.')
  }
  if (!w || !h || w * h > 20_000_000 || Math.max(w, h) > 8192 || Math.min(w, h) < 8)
    throw Error('Image dimensions unsupported. Choose 8–8192 pixels per side, up to 20 MP.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    w = image.naturalWidth
    h = image.naturalHeight
    if (w * h > 20_000_000) throw Error()
    const ratio = Math.min(1, max / Math.max(w, h))
    const c = canvas(Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)))
    context(c).drawImage(image, 0, 0, c.width, c.height)
    return c
  } catch {
    throw Error('Cannot decode this image. Try a smaller JPG or PNG.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
// Visit background pixels connected to an edge. Preserve isolated white details.
function removeBackground(p: Uint8ClampedArray, w: number, h: number, amount: number) {
  if (!amount) return
  const seen = new Uint8Array(w * h),
    queue = new Int32Array(w * h)
  const corners = [0, w - 1, w * (h - 1), w * h - 1].map((i) => p.slice(4 * i, 4 * i + 4))
  let head = 0,
    end = 0
  const visit = (i: number) => {
    if (seen[i]) return
    seen[i] = 1
    const t = 4 * i
    if (
      p[t + 3] < 8 ||
      corners.some(
        (c) =>
          c[3] > 245 && (p[t] - c[0]) ** 2 + (p[t + 1] - c[1]) ** 2 + (p[t + 2] - c[2]) ** 2 < amount ** 2,
      )
    ) {
      p[t + 3] = 0
      queue[end++] = i
    }
  }
  if (amount) {
    for (let x = 0; x < w; x++) {
      visit(x)
      visit(x + w * (h - 1))
    }
    for (let i = 0; i < w * h; i += w) {
      visit(i)
      visit(i + w - 1)
    }
    while (head < end) {
      const i = queue[head++]
      if (i % w) visit(i - 1)
      if (i % w < w - 1) visit(i + 1)
      if (i >= w) visit(i - w)
      if (i < w * (h - 1)) visit(i + w)
    }
  }
}
export function cutout(p: Uint8ClampedArray, w: number, h: number, amount: number) {
  removeBackground(p, w, h, amount)
  let left = w,
    top = h,
    right = 0,
    bottom = 0,
    sum = 0
  const rgb = [0, 0, 0]
  for (let i = 0; i < w * h; i++) {
    if (p[i * 4 + 3] < 50) continue
    const x = i % w,
      y = Math.floor(i / w)
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
    sum++
    for (let c = 0; c < 3; c++) rgb[c] += p[i * 4 + c]
  }
  if (sum < 30)
    throw Error('The background removal erased this garment. Lower the threshold or set it to zero.')
  return {
    left,
    top,
    width: right - left + 1,
    height: bottom - top + 1,
    color: `#${rgb
      .map((n) =>
        Math.round(n / sum)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`,
  }
}
export function previewCutout(raw: HTMLCanvasElement, target: HTMLCanvasElement, amount: number) {
  const { width, height } = raw
  target.width = width
  target.height = height
  const pixels = context(raw).getImageData(0, 0, width, height)
  removeBackground(pixels.data, width, height, amount)
  context(target).putImageData(pixels, 0, 0)
}
export function garment(image: HTMLCanvasElement) {
  const { width: w, height: h } = image
  const pixels = context(image).getImageData(0, 0, w, h)
  const bounds = cutout(pixels.data, w, h, 0)
  const out = canvas(bounds.width, bounds.height)
  context(out).putImageData(pixels, -bounds.left, -bounds.top)
  return { data: out.toDataURL(), color: bounds.color }
}
export async function backup(file: File) {
  if (file.size > 40 * 1024 ** 2) throw Error('Backups must be under 40 MiB.')
  const data = validate(JSON.parse(await file.text()))
  for (const item of data.items) {
    const b = Uint8Array.from(atob(item.data.split(',')[1]), (ch) => ch.charCodeAt(0))
    const [w, h] = dimensions(b)
    if (Math.max(w, h) > 960 || b[0] !== 137) throw Error('Invalid garment size or type.')
    item.data = (await decode(new Blob([b], { type: 'image/png' }), 960)).toDataURL()
  }
  return data
}
export async function store(value?: Closet): Promise<Closet> {
  const db = await new Promise<IDBDatabase>((ok, fail) => {
    const request = indexedDB.open('drapefree', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('wardrobe')
    request.onsuccess = () => ok(request.result)
    request.onerror = () => fail(request.error)
  })
  try {
    return await new Promise<Closet>((ok, fail) => {
      const tx = db.transaction('wardrobe', value ? 'readwrite' : 'readonly')
      const table = tx.objectStore('wardrobe')
      const req = value ? table.put(value, 'v1') : table.get('v1')
      tx.oncomplete = () => {
        try {
          ok(value ?? validate(req.result ?? empty()))
        } catch (e) {
          fail(e)
        }
      }
      tx.onabort = () => fail(tx.error)
    })
  } finally {
    db.close()
  }
}
