// Motion JPEG in a single-stream RIFF AVI. All frames are independent keyframes.
// This fallback trades compression for a portable, dependency-free encoder.
function words(...values: number[]) {
  const data = new ArrayBuffer(values.length * 4)
  const view = new DataView(data)
  values.forEach((value, i) => {
    view.setUint32(i * 4, value, true)
  })
  return data
}
function chunk(tag: string, ...parts: BlobPart[]) {
  const data = new Blob(parts)
  return new Blob([tag, words(data.size), data, ...(data.size % 2 ? [new Uint8Array(1)] : [])])
}
export function avi(frames: Blob[], width: number, height: number, duration: number) {
  const count = frames.length
  if (!count) throw Error('No video frames')
  const us = Math.max(1, Math.round((duration * 1000) / count))
  const max = frames.reduce((a, f) => Math.max(a, f.size), 0)
  const header = chunk(
    'avih',
    words(us, Math.ceil((max * 1e6) / us), 0, 16, count, 0, 1, max, width, height, 0, 0, 0, 0),
  )
  const stream = chunk(
    'strh',
    'vidsMJPG',
    words(0, 0, 0, us, 1000000, 0, count, max, 0xffffffff, 0, 0, width + height * 65536),
  )
  const format = chunk(
    'strf',
    words(40, width, height, 1 + 24 * 65536),
    'MJPG',
    words(width * height * 3, 0, 0, 0, 0),
  )
  const info = chunk('LIST', 'hdrl', header, chunk('LIST', 'strl', stream, format))
  const index: BlobPart[] = []
  let offset = 4
  const movie = frames.map((frame) => {
    const data = chunk('00dc', frame)
    index.push('00dc', words(16, offset, frame.size))
    offset += data.size
    return data
  })
  return new Blob(
    [chunk('RIFF', 'AVI ', info, chunk('LIST', 'movi', new Blob(movie)), chunk('idx1', new Blob(index)))],
    { type: 'video/x-msvideo' },
  )
}
export class JpegClip {
  state = 'recording'
  private frames: Blob[] = []
  private started = performance.now()
  private timer = 0
  private bytes = 0
  constructor(
    private canvas: HTMLCanvasElement,
    private save: (file: Blob) => void,
    private done: () => void,
  ) {
    this.capture()
  }
  private capture = () => {
    if (this.state !== 'recording') return
    this.canvas.toBlob(
      (frame) => {
        if (this.state !== 'recording') return
        if (!frame || frame.type !== 'image/jpeg') {
          this.stop()
          return
        }
        this.frames.push(frame)
        this.bytes += frame.size
        if (this.bytes >= 32 * 1024 ** 2) this.flush()
        this.timer = window.setTimeout(this.capture, 90)
      },
      'image/jpeg',
      0.78,
    )
  }
  private flush() {
    if (!this.frames.length) return
    const now = performance.now()
    this.save(avi(this.frames, this.canvas.width, this.canvas.height, now - this.started))
    this.started = now
    this.frames = []
    this.bytes = 0
  }
  stop() {
    clearTimeout(this.timer)
    this.state = 'inactive'
    this.flush()
    this.done()
  }
}
