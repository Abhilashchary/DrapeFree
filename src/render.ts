import type { Layer, Point, Piece } from './core.js'
import { canvas, context } from './files.js'
const widths: Record<string, number> = { denim: 250, skirt: 320, slip: 306, lehenga: 356 }
export function anchors(points: Point[], w: number, h: number, sample: boolean) {
  const pt = (i: number) => ({ x: points[i].x * w, y: points[i].y * h })
  const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const visible = (i: number) => (points[i]?.visibility ?? 0) > 0.4
  const fallback = {
    x: w * 0.5,
    y: h * (sample ? 0.216 : 0.29),
    span: sample ? w * 0.25 : Math.min(w * 0.43, h * 0.31),
    angle: 0,
    lean: 0,
    torso: h * (sample ? 0.257 : 0.32),
    waist: 1,
  }
  if (!visible(11) || !visible(12)) return fallback
  const [left, right] = [pt(11), pt(12)].sort((a, b) => a.x - b.x)
  const center = mid(left, right)
  const span = Math.hypot(right.x - left.x, right.y - left.y)
  if (span < 0.045 * w || span > w * 1.2) return fallback
  const hip = mid(pt(23), pt(24))
  const ok = visible(23) && visible(24) && hip.y > center.y + span * 0.4
  const angle = Math.max(-0.58, Math.min(0.58, Math.atan2(right.y - left.y, right.x - left.x)))
  const torso = ok ? Math.hypot(hip.y - center.y, hip.x - center.x) : span * 1.35
  const lean = ok
    ? Math.min(
        span * 0.6,
        Math.max(-span * 0.6, (hip.x - center.x) * Math.cos(angle) + (hip.y - center.y) * Math.sin(angle)),
      )
    : 0
  const waist = ok ? Math.max(0.8, Math.min(1.23, Math.abs(pt(23).x - pt(24).x) / span / 0.77)) : 1
  return { ...center, span, angle, torso, lean, waist }
}
export class Renderer {
  images = new Map<string, HTMLImageElement>()
  mask = canvas(1, 1)
  private patterns = new WeakMap<HTMLImageElement, Sleeves>()
  constructor(public output: HTMLCanvasElement) {}
  async prepare(pieces: Piece[]) {
    for (const p of pieces) {
      if (this.images.has(p.id)) continue
      const img = new Image()
      img.src = p.data
      await img.decode()
      this.images.set(p.id, img)
    }
  }
  draw(
    source: CanvasImageSource,
    mirror: boolean,
    sample: boolean,
    points: Point[],
    pieces: Piece[],
    layers: Layer[],
    balanced: boolean,
    motion = false,
  ) {
    const ctx = context(this.output)
    const { width: w, height: h } = this.output
    ctx.clearRect(0, 0, w, h)
    ctx.save()
    if (sample) {
      const bg = ctx.createLinearGradient(0, 0, w, h)
      bg.addColorStop(0, '#eee4d9')
      bg.addColorStop(0.56, '#fbf3e8')
      bg.addColorStop(1, '#e7d9ca')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#ffffff50'
      ctx.beginPath()
      ctx.arc(w * 0.5, h * 0.36, w * 0.384, Math.PI, Math.PI * 2)
      ctx.lineTo(w * 0.884, h)
      ctx.lineTo(w * 0.116, h)
      ctx.fill()
      ctx.fillStyle = '#dbcbb94a'
      ctx.fillRect(0, h * 0.87, w, h * 0.13)
    }
    if (mirror) {
      ctx.translate(w, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(source, 0, 0, w, h)
    ctx.restore()
    if (!layers.length) return
    const a = anchors(points, w, h, sample)
    for (const layer of layers) {
      const p = pieces.find((p) => p.id === layer.id)
      const img = this.images.get(layer.id)
      if (!p || !img) continue
      const bottom = p.kind === 'Bottom'
      const width =
        ((((widths[p.id] ?? (p.id.startsWith('user-') ? (bottom ? 235 : 315) : 326)) * a.span) / 200) *
          layer.scale) /
        100
      const height = (((width * img.naturalHeight) / img.naturalWidth) * layer.length) / 100
      const top = bottom ? a.torso * 0.74 : -a.span * 0.11
      ctx.save()
      ctx.translate(a.x + (w * layer.x) / 100, a.y + (h * layer.y) / 100)
      ctx.rotate(a.angle)
      ctx.globalAlpha = layer.opacity / 100
      if (layer.hue) ctx.filter = `hue-rotate(${layer.hue}deg)`
      let texture: HTMLImageElement | HTMLCanvasElement = img
      if (motion && points.length && ['breton', 'linen', 'jacket', 'kurta', 'tee'].includes(p.id)) {
        const pattern = this.patterns.get(img) ?? separate(img)
        this.patterns.set(img, pattern)
        texture = pattern.body
        for (const side of [-1, 1]) {
          const x = side * width * 0.302,
            y = top + (height * 39) / img.naturalHeight
          ctx.save()
          ctx.translate(x, y)
          ctx.rotate(sleeveAngle(points, side, w, h, a.angle))
          ctx.drawImage(pattern.arms[side === -1 ? 0 : 1], -width / 2 - x, top - y, width, height)
          ctx.restore()
        }
      }
      // Each horizontal mesh strip interpolates between shoulder and hip anchors.
      const strips = points.length ? (balanced ? 32 : 10) : 1
      for (let i = 0; i < strips; i++) {
        const t = i / strips,
          y = top + t * height
        const f = Math.min(1, Math.max(0, y / a.torso))
        const stretch = width * (1 + (a.waist - 1) * f)
        const x = a.lean * f
        ctx.drawImage(
          texture,
          0,
          t * img.naturalHeight,
          img.naturalWidth,
          img.naturalHeight / strips,
          x - stretch / 2,
          y,
          stretch,
          height / strips + (strips > 1 ? 0.65 : 0),
        )
      }
      ctx.restore()
    }
    if (!balanced || !points.length) {
      if (this.mask.width > 1) {
        this.mask.width = 1
        this.mask.height = 1
      }
      return
    }
    // Only restore confident forearms moving in front of the body.
    const mask = this.mask
    if (mask.width !== w || mask.height !== h) {
      mask.width = w
      mask.height = h
    }
    const m = context(mask)
    m.clearRect(0, 0, w, h)
    m.lineWidth = a.span * 0.19
    m.lineCap = 'round'
    for (const i of [13, 14]) {
      const el = points[i],
        wr = points[i + 2]
      if (
        (el?.visibility ?? 0) < 0.65 ||
        (wr?.visibility ?? 0) < 0.65 ||
        (wr.z ?? 0) > (points[i - 2].z ?? 0)
      )
        continue
      m.beginPath()
      m.moveTo(el.x * w, el.y * h)
      m.lineTo(wr.x * w, wr.y * h)
      m.stroke()
    }
    m.save()
    m.globalCompositeOperation = 'source-in'
    if (mirror) {
      m.translate(w, 0)
      m.scale(-1, 1)
    }
    m.drawImage(source, 0, 0, w, h)
    m.restore()
    ctx.drawImage(mask, 0, 0)
  }
}

type Sleeves = { body: HTMLCanvasElement; arms: HTMLCanvasElement[] }
// These seams are defined only for the matching original SVG patterns.
// Arbitrary product uploads stay on the torso mesh to avoid slicing their prints.
function separate(img: HTMLImageElement): Sleeves {
  const w = img.naturalWidth,
    h = img.naturalHeight
  const body = canvas(w, h)
  const center = context(body)
  center.drawImage(img, 0, 0)
  const arms = [-1, 1].map((side) => {
    const arm = canvas(w, h),
      ctx = context(arm)
    const u = (x: number) => (side === -1 ? x : w - x)
    const path = new Path2D()
    path.moveTo(u(0), 0)
    path.lineTo(u(70), 0)
    path.lineTo(u(74), 109)
    path.lineTo(u(57), 194)
    path.lineTo(u(55), 236)
    path.lineTo(u(0), 236)
    path.closePath()
    center.globalCompositeOperation = 'destination-out'
    center.fill(path)
    ctx.clip(path)
    ctx.drawImage(img, 0, 0)
    return arm
  })
  return { body, arms }
}
export function sleeveAngle(points: Point[], side: number, w: number, h: number, angle: number) {
  const left = points[11].x < points[12].x ? 11 : 12
  const i = side === -1 ? left : 23 - left
  const from = points[i],
    to = points[i + 2]
  if ((to.visibility ?? 0) < 0.6 || (from.visibility ?? 0) < 0.6) return 0
  const dx = (to.x - from.x) * w,
    dy = (to.y - from.y) * h
  if (Math.hypot(dx, dy) < 0.025 * h) return 0
  const difference = Math.atan2(dy, dx) - angle - Math.atan2(1, side * 0.19)
  return Math.max(-2.65, Math.min(2.65, Math.atan2(Math.sin(difference), Math.cos(difference))))
}
