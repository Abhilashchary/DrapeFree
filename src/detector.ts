type Vision = typeof import('@mediapipe/tasks-vision')
export type Detector = import('@mediapipe/tasks-vision').PoseLandmarker
const root = new URL('../vendor/', import.meta.url)
export async function createDetector(live: boolean, canvas?: HTMLCanvasElement): Promise<Detector> {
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
  return PoseLandmarker.createFromOptions(files, {
    ...(canvas ? { canvas } : {}),
    baseOptions: { modelAssetBuffer: new Uint8Array(data), delegate: 'CPU' },
    runningMode: live ? 'VIDEO' : 'IMAGE',
    numPoses: 1,
    minPoseDetectionConfidence: 0.42,
    minTrackingConfidence: 0.45,
  })
}
