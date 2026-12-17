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

## Runtime boundaries

| File | Responsibility and interface |
| --- | --- |
| [app.ts](src/app.ts) | Connect controls, wardrobe and previews. Local Studio UI is enabled only for the exact loopback origin on port 4174. |
| [camera.ts](src/camera.ts) | Stream ownership, facing mode, visibility cleanup, source generations, worker lifetime and recording. Late permission responses release their tracks. |
| [pose.ts](src/pose.ts), [tracker.ts](src/tracker.ts) and [detector.ts](src/detector.ts) | Accept one transferred ImageBitmap, live flag and monotonic timestamp. Return normalized 33-point landmarks and detector time, an empty list, or an error. Close bitmaps on completion. |
| [core.ts](src/core.ts) | Layer conflicts, category suggestions, ranking, constraints, validation, smoothing and short-term prediction. No persistence or image transport. |
| [render.ts](src/render.ts) | Cache decoded garments, anchor at shoulders and hips, warp strips, approximate forearm overlap and optionally rotate authored sleeve regions. |
| [files.ts](src/files.ts), [brush.ts](src/brush.ts) and [avi.ts](src/avi.ts) | File bounds, re-encoding, connected background fill, reversible cutout editing, wardrobe transactions and Motion JPEG fallback. |
| [build.mjs](scripts/build.mjs) and [service worker](static/sw.js) | Assemble static files and pinned WASM, verify model bytes and build scoped hashes. Activate a replacement once prior clients close. POST requests are never cached. |
| [Extension](extension/README.md) | Explicit context action, one credential-free fetch and one confirmable import on port 4173. No retail site injection. |
| [Studio](studio/README.md) | Optional install, isolated generation function, CLI and single-job HTTP transport. The browser does not send the wardrobe database. |

### Timing and failure handling

Lite caps preview dimensions at 800 px and detection at 320 px on the long side. Balanced and Motion use 1440 and 512 px. Those tracking sizes apply to a dedicated worker. With WebGL2 on a page canvas only, detection falls back to 320 px on the UI thread. This path can briefly block interaction during startup. With no WebGL2, use manual fit. The drawing loop targets ceilings of 18 or 30 draws per second. Detection starts only when no request is in flight and the elapsed interval exceeds the larger of the mode floor (120 or 65 ms) and 1.3 times measured detector time. Page-mode detection instead waits at least 240 ms or three times detector duration, whichever is longer. These are scheduling parameters. They cannot guarantee frame rate or detect heat. A stalled detector times out after 30 seconds.

Both shoulders need sufficient visibility. A short loss can retain the last known pose for 400 ms. Large jumps bypass smoothing. Mode switches and source replacement invalidate the previous worker. The renderer can fit a manual texture without any landmark model. Motion uses a short bounded prediction and separate sleeve regions on five illustrated pieces. A user upload has no authored joints. Balanced uses the same cutout algorithm as Lite. The extra work is in resolution, mesh and approximate occlusion.

### Storage and migration

The version 1 IndexedDB database is named drapefree. Its wardrobe object store holds a single versioned snapshot under v1. A write replaces that record in one transaction. A failed write keeps the session usable and requests a backup. Settings use the drapefree localStorage key. Portraits, camera frames, generated images and transient job keys stay out of the saved snapshot.

The portable JSON format is defined by Closet in core.ts. User garment IDs remain stable across restores and saved looks reference IDs, so preserve existing starter IDs. Write new schema migrations against an exported copy. Validate the old shape, map to the next version, revalidate, then commit atomically. Preserve the last compatible export until a clean reload and comparison pass. Refuse unknown versions without overwriting the database. Avoid competing writers in multiple tabs.

### Replacing a model

For browser pose, keep the worker message contract and MediaPipe landmark index convention or map another detector's results to that convention. Check the model license, source, validity and checksum in both installer and worker. Rerun the moving-frame benchmark, interrupted-download test, cache integrity check and manual path. For Studio, the boundary is generate.run(person, garment, category, steps, seed) returning a Pillow image. A different backend must preserve isolation, category mapping, cancellation, result size checks and offline operation. There is one implemented backend per task. No runtime model marketplace or plugin execution is provided.
