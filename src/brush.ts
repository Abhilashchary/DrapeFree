import { context, previewCutout } from './files.js'

type XY = { x: number; y: number }

// Keep a single undo image and edit only a bounded copy of the garment.
// The keyboard cursor is drawn on a separate canvas and never exported.
export function brushEditor(
  image: HTMLCanvasElement,
  tools: HTMLDetailsElement,
  mode: HTMLSelectElement,
  size: HTMLInputElement,
  undo: HTMLButtonElement,
  reset: HTMLButtonElement,
  changed: () => void,
) {
  let raw: HTMLCanvasElement | undefined
  let before: ImageData | undefined
  let previous: XY | undefined
  let cursor: XY = { x: 0, y: 0 }
  let pointer: number | undefined
  let threshold = 0
  const guide = document.createElement('canvas')
  guide.setAttribute('aria-hidden', 'true')
  image.after(guide)
  function radius() {
    return (Number(size.value) * image.width) / (2 * Math.max(1, image.getBoundingClientRect().width))
  }
  function showCursor() {
    const ctx = context(guide)
    ctx.clearRect(0, 0, guide.width, guide.height)
    if (!tools.open || !raw || document.activeElement !== image || pointer !== undefined) return
    ctx.beginPath()
    ctx.arc(cursor.x, cursor.y, radius(), 0, Math.PI * 2)
    ctx.lineWidth = Math.max(2, radius() / 5)
    ctx.strokeStyle = '#111'
    ctx.stroke()
    ctx.lineWidth /= 2
    ctx.strokeStyle = '#fff'
    ctx.stroke()
  }
  function point(e: PointerEvent) {
    const r = image.getBoundingClientRect()
    return {
      x: ((e.clientX - r.left) * image.width) / r.width,
      y: ((e.clientY - r.top) * image.height) / r.height,
    }
  }
  function mark(to: XY) {
    if (!raw) return
    const ctx = context(image)
    if (!previous) before = ctx.getImageData(0, 0, image.width, image.height)
    const from = previous ?? to
    ctx.save()
    ctx.lineWidth = radius() * 2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x + 0.001, to.y)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.stroke()
    if (mode.value === 'Restore') {
      ctx.globalCompositeOperation = 'source-over'
      ctx.strokeStyle = ctx.createPattern(raw, 'no-repeat') ?? 'transparent'
      ctx.stroke()
    }
    ctx.restore()
    previous = to
    cursor = to
  }
  function finish() {
    if (!previous) return
    pointer = undefined
    previous = undefined
    undo.disabled = reset.disabled = false
    changed()
    showCursor()
  }
  function load(source?: HTMLCanvasElement, amount = 0) {
    raw = source
    threshold = amount
    before = previous = pointer = undefined
    undo.disabled = reset.disabled = true
    if (raw) previewCutout(raw, image, amount)
    else {
      image.width = image.height = 1
      tools.open = false
    }
    guide.width = image.width
    guide.height = image.height
    cursor = { x: image.width / 2, y: image.height / 2 }
    if (raw) changed()
    showCursor()
  }
  tools.ontoggle = () => {
    if (tools.open) {
      image.tabIndex = 0
      image.setAttribute('aria-describedby', 'brushHint')
    } else {
      finish()
      image.removeAttribute('tabindex')
      image.removeAttribute('aria-describedby')
    }
    showCursor()
  }
  image.onpointerdown = (e) => {
    if (!tools.open || !raw || !e.isPrimary || e.button !== 0) return
    pointer = e.pointerId
    image.setPointerCapture(pointer)
    mark(point(e))
    showCursor()
  }
  image.onpointermove = (e) => {
    if (e.pointerId === pointer) mark(point(e))
  }
  image.onpointerup =
    image.onpointercancel =
    image.onlostpointercapture =
      (e) => {
        if (e.pointerId === pointer) finish()
      }
  image.onfocus = image.onblur = size.oninput = showCursor
  image.onkeydown = (e) => {
    if (!raw || !tools.open || pointer !== undefined) return
    const step = e.shiftKey ? 1 : Math.max(1, radius() / 2)
    if (e.key === 'ArrowRight') cursor.x = Math.min(image.width, cursor.x + step)
    else if (e.key === 'ArrowLeft') cursor.x = Math.max(0, cursor.x - step)
    else if (e.key === 'ArrowUp') cursor.y = Math.max(0, cursor.y - step)
    else if (e.key === 'ArrowDown') cursor.y = Math.min(image.height, cursor.y + step)
    else if (e.key === ' ') {
      mark(cursor)
      finish()
    } else return
    e.preventDefault()
    showCursor()
  }
  undo.onclick = () => {
    if (!before) return
    context(image).putImageData(before, 0, 0)
    before = undefined
    undo.disabled = true
    changed()
  }
  reset.onclick = () => load(raw, threshold)
  return load
}
