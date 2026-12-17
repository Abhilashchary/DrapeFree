// Classic worker keeps MediaPipe's synchronous WASM inference off the UI thread.
// The main thread posts exactly one bitmap at a time.
let detector: import('./detector.js').Detector | undefined
self.onmessage = async (event: MessageEvent<{ live: boolean; frame: ImageBitmap; time: number }>) => {
  const { frame, live, time } = event.data
  try {
    if (!detector) {
      const { createDetector } = await import('./detector.js')
      detector = await createDetector(live)
    }
    const before = performance.now()
    const result = live ? detector.detectForVideo(frame, time) : detector.detect(frame)
    self.postMessage({ points: result.landmarks[0] ?? [], ms: performance.now() - before })
  } catch (e) {
    self.postMessage({ error: String(e) })
  } finally {
    frame.close()
  }
}
