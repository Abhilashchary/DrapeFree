// Classic worker keeps MediaPipe's synchronous WASM inference off the UI thread.
// The main thread posts exactly one bitmap at a time.
type Vision = typeof import('@mediapipe/tasks-vision')
type Detector = import('@mediapipe/tasks-vision').PoseLandmarker
let detector: Detector | undefined
const root = new URL('../vendor/', self.location.href)
async function start(live: boolean) {
  const url = new URL('vision_bundle.mjs', root).href
  const { FilesetResolver, PoseLandmarker }: Vision = await import(url)
  const [files, response] = await Promise.all([
    FilesetResolver.forVisionTasks(new URL('wasm', root).href),
    fetch(new URL('pose.task', root)),
  ])
  if (!response.ok) throw Error('Pose model unavailable')
  const data = await response.arrayBuffer()
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
  if (hash !== '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a')
    throw Error('Pose model checksum mismatch')
  detector = await PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: new Uint8Array(data), delegate: 'CPU' },
    runningMode: live ? 'VIDEO' : 'IMAGE',
    numPoses: 1,
    minPoseDetectionConfidence: 0.42,
    minTrackingConfidence: 0.45,
  })
}
self.onmessage = async (event: MessageEvent<{ live: boolean; frame: ImageBitmap; time: number }>) => {
  const { frame, live, time } = event.data
  try {
    if (!detector) await start(live)
    if (!detector) throw Error('Cannot start pose detector')
    const before = performance.now()
    const result = live ? detector.detectForVideo(frame, time) : detector.detect(frame)
    self.postMessage({ points: result.landmarks[0] ?? [], ms: performance.now() - before })
  } catch (e) {
    self.postMessage({ error: String(e) })
  } finally {
    frame.close()
  }
}
