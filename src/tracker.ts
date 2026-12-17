import type { Detector } from './detector.js'

// Some WebKit builds have WebGL on HTML canvas only. The CPU delegate still
// needs a graphics context for transferring textures to the vision graph.
type Path = 'worker' | 'page' | 'manual'
let cachedPath: Path | undefined
function supportsGraphics(make: () => HTMLCanvasElement | OffscreenCanvas) {
  try {
    const gl = make().getContext('webgl2') as WebGL2RenderingContext | null
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}
export function trackingPath(): Path {
  if (cachedPath) return cachedPath
  if (typeof WebAssembly !== 'object') return 'manual'
  if (
    typeof Worker === 'function' &&
    typeof createImageBitmap === 'function' &&
    supportsGraphics(() => new OffscreenCanvas(1, 1))
  )
    cachedPath = 'worker'
  else cachedPath = supportsGraphics(() => document.createElement('canvas')) ? 'page' : 'manual'
  return cachedPath
}
export function createTracker() {
  const path = trackingPath()
  if (path === 'worker') return new Worker(new URL('./pose.js', import.meta.url))
  if (path === 'page') return new PageTracker()
  throw Error('No graphics context available')
}

export class PageTracker {
  private detector?: Detector
  private stopped = false
  onmessage?: (e: MessageEvent) => void
  onerror?: () => void

  async detect(frame: HTMLCanvasElement, time: number, live: boolean) {
    try {
      if (!this.detector) {
        const { createDetector } = await import('./detector.js')
        if (this.stopped) return
        const model = await createDetector(live, document.createElement('canvas'))
        if (this.stopped) {
          model.close()
          return
        }
        this.detector = model
      }
      const before = performance.now()
      const result = live ? this.detector.detectForVideo(frame, time) : this.detector.detect(frame)
      const data = { points: result.landmarks[0] ?? [], ms: performance.now() - before }
      this.onmessage?.(new MessageEvent('message', { data }))
    } catch {
      if (!this.stopped) this.onerror?.()
    }
  }
  terminate() {
    this.stopped = true
    this.detector?.close()
    this.detector = undefined
  }
}
