# Design decisions

The core is a static HTTPS or loopback application. The trust boundary is the browser origin. A person image or video frame goes to a canvas, local pose inference and the compositing pass. Downloading the resulting canvas is a user action. Only garments, outfit settings and preferences belong in persistent user storage. Model assets and application files live separately in a versioned service worker cache. No remote API, analytics, authentication or paid runtime service belongs in the core.

## Technology review

| Candidate | Reason for choice or deferral |
| --- | --- |
| TypeScript, DOM, CSS, Canvas 2D | Static ES modules, explicit ownership of camera resources, no UI runtime. Canvas is adequate for textured strips, alpha masks and local export. |
| React, Vite, Tailwind | No need for a component runtime, bundler or utility compiler at this size. Reconsider with routing or larger teams. |
| MediaPipe Tasks Vision, WASM | The [web pose task](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web) provides 33 points with an image and video API. Use a single person, CPU delegate, reduced input and throttled inference. Browser graphics support can still be necessary. Manual placement is independent. |
| WebGL, WebGPU, ONNX Runtime Web, Three.js | Avoid another inference stack and shader or 3D requirements. A second model would need measured memory, real device benefits and a weight audit. |
| IndexedDB, service workers | Asynchronous structured storage, repeat loads without connectivity and scope isolation. Quota and eviction require visible fallback and portable export. |
| Python, PyTorch, OpenCV, ONNX | Separate opt-in environment for FASHN stills only. Keep Python dependencies out of the web installation. |
| FastAPI, SQLite, Tauri | No always-on backend, second database or native shell is needed for this release. |
| GitHub Actions and Pages | Public repository, standard Linux checks and optional static hosting. No premium runners or provisioned servers. Site must also work in a subdirectory. |

## Acceptance targets

1. Fit a sample, upload a garment and move it even when the pose runtime is unavailable. Do not require a photo to start.
2. No camera permission on page load. Stop tracks on source replacement, document hide and page exit. Keep a manual path after denial.
3. Observe genuine local pose detection on a known input. Skip stale work. Never advertise photorealism based on a tracked texture.
4. Reload offline after the cache is ready. Exercise both mobile and desktop widths, bad inputs, local delete and restore.
5. Keep the source, lockfile, model provenance, install commands, checks and known failures together. Measure latency on specified hardware before setting a device support floor.
