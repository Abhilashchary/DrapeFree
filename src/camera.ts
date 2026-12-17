import { createTracker, PageTracker } from './tracker.js'
import { JpegClip } from './avi.js'
import { cameraError, deviceMode, type Point, project, smooth } from './core.js'
import { canvas, context } from './files.js'

export class Camera {
  model = new Image()
  video = document.createElement('video')
  frame = canvas(1, 1)
  stream?: MediaStream
  worker?: Worker | PageTracker
  picture?: HTMLCanvasElement
  pose: Point[] = []
  mode = 'Auto'
  follow = true
  facing = 'user'
  generation = 0
  private busy = false
  private last = 0
  private lastGood = 0
  private prior: Point[] = []
  private elapsed = 0
  get displayPose() {
    return this.mode === 'Motion' && this.stream
      ? project(this.prior, this.pose, this.elapsed, performance.now() - this.lastGood)
      : this.pose
  }
  private request = 0
  private timeout = 0
  private interval = 100
  private lastPaint = 0
  private recording?: MediaRecorder | JpegClip
  constructor(
    public out: HTMLCanvasElement,
    public status: HTMLElement,
    public paint: () => void,
    public notice: (message: string) => void,
    public refresh: () => void,
  ) {
    this.model.src = './model.svg'
    this.video.playsInline = true
    this.video.muted = true
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && (this.stream || this.opening)) this.sample()
    })
    window.addEventListener('pagehide', () => this.stop())
  }
  opening = false
  get source() {
    return this.stream ? this.video : (this.picture ?? this.model)
  }
  get sampleMode() {
    return !this.stream && !this.picture
  }
  get mirror() {
    return !!this.stream && this.facing === 'user'
  }
  get balanced() {
    if (this.mode === 'Motion') return true
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
    return (
      (this.mode === 'Auto' ? deviceMode(navigator.hardwareConcurrency ?? 2, memory) : this.mode) ===
      'Balanced'
    )
  }
  get recordingNow() {
    return this.recording?.state === 'recording'
  }
  record(save: (file: Blob) => void) {
    if (this.recordingNow) {
      this.recording?.stop()
      return
    }
    if (!this.stream) return
    const fallback = () => {
      this.recording = new JpegClip(this.out, save, () => {
        this.refresh()
      })
      this.notice('Recording a Motion JPEG clip. Use a player that supports AVI.')
      this.refresh()
    }
    if (!window.MediaRecorder || !this.out.captureStream) {
      fallback()
      return
    }
    let stream: MediaStream
    try {
      stream = this.out.captureStream(this.balanced ? 24 : 15)
    } catch {
      fallback()
      return
    }
    const release = () =>
      stream.getTracks().forEach((t) => {
        t.stop()
      })
    try {
      const rec = new MediaRecorder(stream)
      const chunks: Blob[] = []
      this.recording = rec
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
        if (chunks.reduce((size, b) => size + b.size, 0) > 64 * 1024 ** 2 && rec.state === 'recording') {
          this.notice('Saving clip to release memory. Start a new recording to continue.')
          rec.stop()
        }
      }
      rec.onerror = () => {
        this.notice('Recording failed. Take a snapshot instead.')
        release()
      }
      rec.onstop = () => {
        release()
        if (this.recording === rec) this.recording = undefined
        if (chunks.length) save(new Blob(chunks, { type: rec.mimeType || chunks[0].type }))
        else this.notice('No frames recorded. Please try a longer recording.')
        this.refresh()
      }
      rec.start(1000)
      this.refresh()
    } catch {
      release()
      fallback()
    }
  }
  private clearDetector() {
    this.worker?.terminate()
    this.worker = undefined
    this.busy = false
    clearTimeout(this.timeout)
    this.pose = []
    this.lastGood = 0
    this.prior = []
    this.last = 0
    this.interval = 100
  }
  stop() {
    this.generation++
    this.opening = false
    if (this.recordingNow) this.recording?.stop()
    this.clearDetector()
    cancelAnimationFrame(this.request)
    this.stream?.getTracks().forEach((t) => {
      t.stop()
    })
    this.stream = undefined
    this.video.srcObject = null
    this.picture = undefined
    this.frame.width = 1
    this.frame.height = 1
  }
  sample() {
    this.stop()
    this.configure()
  }
  usePhoto(c: HTMLCanvasElement) {
    this.stop()
    this.picture = c
    this.configure()
  }
  async open(rear = false) {
    this.stop()
    const token = this.generation
    this.opening = true
    this.status.textContent = 'Waiting for camera…'
    this.refresh()
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error('Unsupported')
      const facing = rear ? 'environment' : 'user'
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: rear ? { exact: facing } : { ideal: facing },
          width: { ideal: this.balanced ? 1280 : 640 },
        },
        audio: false,
      })
      if (token !== this.generation) {
        stream.getTracks().forEach((t) => {
          t.stop()
        })
        return
      }
      this.stream = stream
      const track = stream.getVideoTracks()[0]
      this.facing = track.getSettings().facingMode ?? facing
      track.onended = () => {
        if (this.stream === stream) {
          this.sample()
          this.notice('Camera stopped. Reconnect to try again.')
        }
      }
      this.video.srcObject = stream
      await this.video.play()
      if (token !== this.generation) return
      this.opening = false
      this.configure()
    } catch (e) {
      if (token === this.generation) {
        this.sample()
        this.notice(cameraError(e))
      }
    }
  }
  configure() {
    if (this.recordingNow) this.recording?.stop()
    this.clearDetector()
    cancelAnimationFrame(this.request)
    const live = !!this.stream
    const w = live ? this.video.videoWidth : (this.picture?.width ?? 800)
    const h = live ? this.video.videoHeight : (this.picture?.height ?? 1000)
    const ratio = Math.min(1, (this.balanced ? 1440 : 800) / Math.max(w, h))
    this.out.width = Math.max(1, Math.round(w * ratio))
    this.out.height = Math.max(1, Math.round(h * ratio))
    this.status.textContent = this.sampleMode ? 'Sample model' : 'Manual fit'
    if (this.follow && !this.sampleMode) {
      try {
        const worker = createTracker()
        this.worker = worker
        this.status.textContent = 'Loading pose model…'
        worker.onmessage = (e: MessageEvent) => {
          if (worker !== this.worker) return
          clearTimeout(this.timeout)
          this.busy = false
          if (e.data.error) {
            this.failed()
            return
          }
          const pts: Point[] = e.data.points
          this.interval =
            worker instanceof PageTracker
              ? Math.max(240, e.data.ms * 3)
              : Math.max(this.balanced ? 65 : 120, e.data.ms * 1.3)
          const time = performance.now()
          if (pts.length && (pts[11].visibility ?? 0) > 0.4 && (pts[12].visibility ?? 0) > 0.4) {
            this.prior = this.pose
            this.elapsed = time - this.lastGood
            this.pose = smooth(this.pose, pts, this.balanced ? 0.57 : 0.7)
            this.lastGood = time
            this.status.textContent = live
              ? `Tracking · ${this.mode === 'Motion' ? 'Motion 2D' : this.balanced ? 'Balanced' : 'Lite'}`
              : 'Pose detected'
          } else if (!live || time - this.lastGood > 400) {
            this.pose = []
            this.status.textContent = live ? 'Show shoulders · manual fit' : 'No pose · manual fit'
          }
          if (!live) {
            worker.terminate()
            this.worker = undefined
            this.paint()
          }
        }
        worker.onerror = () => {
          if (this.worker === worker) this.failed()
        }
        this.detect(performance.now())
      } catch {
        this.failed()
      }
    }
    this.refresh()
    this.paint()
    if (live) this.request = requestAnimationFrame(this.loop)
  }
  private failed() {
    this.clearDetector()
    this.status.textContent = 'Manual fit'
    this.notice(
      'Pose tracking unavailable. Check offline files and browser graphics. Drag the garment to fit.',
    )
  }
  private loop = (now: number) => {
    if (!this.stream) return
    if (now - this.lastPaint >= 1000 / (this.balanced ? 30 : 18) - 1) {
      this.lastPaint = now
      this.paint()
      if (now - this.last > this.interval) this.detect(now)
    }
    this.request = requestAnimationFrame(this.loop)
  }
  private detect(now: number) {
    const worker = this.worker
    if (this.busy || !worker) return
    this.last = now
    this.busy = true
    const { width: w, height: h } = this.out
    const scale = Math.min(
      1,
      (this.balanced && !(worker instanceof PageTracker) ? 512 : 320) / Math.max(w, h),
    )
    const c = this.frame
    const targetWidth = Math.max(1, Math.round(w * scale)),
      targetHeight = Math.max(1, Math.round(h * scale))
    if (c.width !== targetWidth || c.height !== targetHeight) {
      c.width = targetWidth
      c.height = targetHeight
    }
    const ctx = context(c)
    ctx.resetTransform()
    ctx.clearRect(0, 0, c.width, c.height)
    if (this.mirror) {
      ctx.translate(c.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(this.source, 0, 0, c.width, c.height)
    this.timeout = window.setTimeout(() => {
      if (this.worker === worker) this.failed()
    }, 30000)
    if (worker instanceof PageTracker) {
      worker.detect(c, now, !!this.stream)
      return
    }
    createImageBitmap(c)
      .then((frame) => {
        if (worker !== this.worker) {
          frame.close()
          return
        }
        worker.postMessage({ frame, time: now, live: !!this.stream }, [frame])
      })
      .catch(() => {
        if (worker === this.worker) this.failed()
      })
  }
}
