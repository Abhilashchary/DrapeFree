export const kinds = ['Top', 'Bottom', 'Dress', 'Outerwear'] as const
export type Kind = (typeof kinds)[number]
export interface Piece {
  id: string
  name: string
  kind: Kind
  color: string
  collection: string
  data: string
}
export const fit = { x: 0, y: 0, scale: 100, length: 100, opacity: 100, hue: 0 }
export type Layer = typeof fit & { id: string }
export interface Look {
  name: string
  layers: Layer[]
  day: string
}
export interface Closet {
  version: 1
  items: Piece[]
  looks: Look[]
}
export const empty = (): Closet => ({ version: 1, items: [], looks: [] })
export const starter: Piece[] = [
  ['breton', 'Breton knit', 'Top', '#273348'],
  ['linen', 'Linen shirt', 'Top', '#b9bfa3'],
  ['kurta', 'Rose kurta', 'Dress', '#b64647'],
  ['denim', 'Wide-leg jeans', 'Bottom', '#537293'],
  ['slip', 'Satin dress', 'Dress', '#295c51'],
  ['jacket', 'Chore jacket', 'Outerwear', '#ae7149'],
  ['skirt', 'Pleated skirt', 'Bottom', '#a25845'],
  ['tee', 'Lilac tee', 'Top', '#a390c0'],
  ['lehenga', 'Festive skirt', 'Bottom', '#9b3346'],
].map(([id, name, kind, color]) => ({
  id,
  name,
  kind: kind as Kind,
  color,
  collection: 'Essentials',
  data: `./pieces/${id}.svg`,
}))
export function classify(name: string): Kind {
  if (/pants|jeans|shorts|skirt|lehenga|trouser|salwar|legging/i.test(name)) return 'Bottom'
  if (/dress|gown|kurta|kurti|sherwani|jumpsuit/i.test(name)) return 'Dress'
  if (/jacket|coat|blazer|cardigan/i.test(name)) return 'Outerwear'
  return 'Top'
}
export function wear(layers: Layer[], piece: Piece, all: Piece[]): Layer[] {
  const kind = (l: Layer) => all.find((p) => p.id === l.id)?.kind
  const rest = layers.filter(
    (l) =>
      kind(l) !== piece.kind &&
      (piece.kind === 'Outerwear' ||
        kind(l) === 'Outerwear' ||
        (kind(l) !== 'Dress' && piece.kind !== 'Dress')),
  )
  const order = ['Bottom', 'Dress', 'Top', 'Outerwear']
  return [...rest, { ...fit, id: piece.id }].sort(
    (a, b) => order.indexOf(kind(a) ?? '') - order.indexOf(kind(b) ?? ''),
  )
}
export function colorInfo(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
  const hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    d = hi - lo
  const h = d === 0 ? 0 : hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { hue: (360 + h * 60) % 360, neutral: d < 0.19, light: (hi + lo) / 2 }
}
export function recommend(all: Piece[], event: string, season: string, pref: string) {
  const sets: Piece[][] = []
  const bottoms = all.filter((p) => p.kind === 'Bottom')
  const outer = all.find((p) => p.kind === 'Outerwear')
  for (const p of all.filter((p) => p.kind === 'Top' || p.kind === 'Dress')) {
    for (const b of p.kind === 'Dress' || !bottoms.length ? [null] : bottoms) {
      const pieces = b ? [p, b] : [p]
      if (season === 'Cool' && outer) pieces.push(outer)
      sets.push(pieces)
    }
  }
  const matches: Record<string, RegExp> = {
    Work: /shirt|jacket|trouser|linen|blazer/i,
    Festive: /rose|kurta|satin|lehenga|festive|silk/i,
    Everyday: /jeans|tee|breton|knit/i,
  }
  return sets
    .map((items) => {
      const [a, b] = items.map((p) => colorInfo(p.color))
      const gap = b ? Math.abs(a.hue - b.hue) : 0
      const harmony = !b || a.neutral || b.neutral || gap < 55 || gap > 305 || Math.abs(gap - 180) < 35
      const reason = !b
        ? 'One-piece look'
        : a.neutral || b.neutral
          ? 'Neutral pairing'
          : gap < 55 || gap > 305
            ? 'Related hues'
            : Math.abs(gap - 180) < 35
              ? 'Complementary hues'
              : 'Mixed hues'
      const score = items.reduce(
        (n, p) =>
          n +
          (matches[event].test(p.name) ? 4 : 0) +
          (pref === 'Any' ? 0 : (pref === 'Muted') === colorInfo(p.color).neutral ? 2 : 0) +
          (season === 'Warm' && /linen|tee|skirt|slip|dress/i.test(p.name) ? 2 : 0),
        harmony ? 2 : 0,
      )
      return { items, score, reason }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
}
export const limits = {
  x: [-75, 75],
  y: [-75, 75],
  scale: [30, 230],
  length: [40, 200],
  opacity: [10, 100],
  hue: [-180, 180],
}
export function validate(value: unknown): Closet {
  const data = value as Closet
  const fail = () => {
    throw Error('Invalid or incompatible wardrobe backup. No changes made.')
  }
  if (
    !data ||
    data.version !== 1 ||
    !Array.isArray(data.items) ||
    !Array.isArray(data.looks) ||
    data.items.length > 60 ||
    data.looks.length > 100
  )
    fail()
  const ids = new Set(starter.map((p) => p.id))
  const label = (s: string) => typeof s === 'string' && s.trim().length > 0 && s.length <= 50
  for (const p of data.items) {
    if (
      !p ||
      typeof p.id !== 'string' ||
      !/^user-[a-f0-9-]{36}$/.test(p.id) ||
      ids.has(p.id) ||
      !label(p.name) ||
      !label(p.collection) ||
      !kinds.includes(p.kind) ||
      !/^#[a-f0-9]{6}$/i.test(p.color) ||
      typeof p.data !== 'string' ||
      p.data.length > 6_000_000 ||
      !/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(p.data)
    )
      fail()
    ids.add(p.id)
  }
  for (const look of data.looks) {
    if (
      !look ||
      !label(look.name) ||
      typeof look.day !== 'string' ||
      !/^($|\d{4}-\d\d-\d\d)$/.test(look.day) ||
      !Array.isArray(look.layers) ||
      look.layers.length < 1 ||
      look.layers.length > 3
    )
      fail()
    for (const layer of look.layers) {
      if (!ids.has(layer.id)) fail()
      for (const [key, [min, max]] of Object.entries(limits)) {
        const n = layer[key as keyof typeof fit]
        if (!Number.isFinite(n) || n < min || n > max) fail()
      }
    }
  }
  return data
}
export type Point = { x: number; y: number; visibility?: number; z?: number }
export function smooth(prev: Point[], now: Point[], factor: number) {
  return now.map((p, i) => {
    const old = prev[i]
    if (!old || Math.hypot(p.x - old.x, p.y - old.y) > 0.25) return p
    return { ...p, x: old.x + (p.x - old.x) * factor, y: old.y + (p.y - old.y) * factor }
  })
}
export function deviceMode(cores: number, memory: number) {
  return cores <= 4 || memory <= 4 ? 'Lite' : 'Balanced'
}
export function cameraError(e: unknown) {
  const name = (e as Error)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Camera access denied. Allow camera access in site settings or choose a photo.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'No matching camera found. Try another camera or choose a photo.'
  return 'Camera unavailable. Close other camera apps, use HTTPS or localhost, or choose a photo.'
}

// Predict only a fraction of one observed interval. Velocity is bounded to
// prevent large jumps from continuing after fast turns or a lost detection.
export function project(prev: Point[], now: Point[], elapsed: number, age: number) {
  if (!prev.length || elapsed <= 0 || elapsed > 350 || age > 200) return now
  const factor = Math.min(0.55, age / elapsed)
  return now.map((p, i) => {
    const old = prev[i]
    if (!old || Math.hypot(p.x - old.x, p.y - old.y) > 0.07) return p
    return { ...p, x: p.x + (p.x - old.x) * factor, y: p.y + (p.y - old.y) * factor }
  })
}
