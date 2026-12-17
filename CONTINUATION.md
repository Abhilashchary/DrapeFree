# DrapeFree continuation notes

Last review 17 December 2026 · 0.1.0 preview · [PR 1](https://github.com/Abhilashchary/DrapeFree/pull/1) from feature/local-fitting-room to main. The original main contained the Apache 2.0 license. Work is organized as reviewable commits. Read the current PR state and commit history before choosing a base. Do not replace working code with a new scaffold.

## Current behavior

- Static TypeScript PWA with an original illustrated model, nine starter garments, camera and stills, manual placement, local import with editable background removal, layers, hue, snapshots, silent recording and themes. Auto chooses Lite or Balanced. Motion uses predictive tracking and rotating sleeves on five patterns.
- The detector validates Pose Landmarker Lite after download and at use. A CPU worker is preferred. A reduced-rate page path handles WebKit builds with page-only WebGL2. Manual fit remains available if initialization fails. The service worker preloads the static app and verified model for offline use.
- IndexedDB wardrobe, search and collections, dated favorites, local comparison, JSON portability and rule-based suggestions. Data stays on the chosen browser origin. The extension hands one permitted HTTPS image to port 4173 after a right click. Users confirm the cutout.
- Optional Linux Studio uses one local FASHN backend. The installer verifies all downloads and specializes a pinned upstream revision for segmentation-free, flat-lay inference. A separate human parser is excluded. Generation is available from the CLI and the loopback browser UI on 4174. Each inference process installs socket restrictions before loading the ML stack. No Python code or generative weights are needed in the public PWA.
- The design reference was studied through public pages only. Compare the implementation with [the parity matrix](docs/PARITY.md). See [security](SECURITY.md), [model provenance](docs/MODELS.md), [measured timings](docs/BENCHMARKS.md) and [test evidence](docs/TESTING.md) before making performance or license claims.

## Resume and verify

While the branch is open, start a clean working copy using the following commands. Keep the test ports free. The first setup and optional benchmark fixture require connectivity.

~~~sh
git clone --branch feature/local-fitting-room https://github.com/Abhilashchary/DrapeFree.git
cd DrapeFree
git status --short
git log --oneline -12
npm run setup
npx playwright install --with-deps chromium firefox webkit
CROSS_BROWSER=1 npm run check
node scripts/check-extension.mjs
curl --fail --location https://storage.googleapis.com/mediapipe-assets/pose.jpg -o .cache/pose-sample.jpg
BENCH=1 npm run test:browser
npm audit
~~~

The POSIX environment assignments apply to one command. For manual QA start npm start after testing. Use the exact [local address](http://127.0.0.1:4173/). On the supported Linux target, follow [Studio setup](studio/README.md) in a separate environment and run python studio/test_studio.py -v. Do not commit .cache, a virtual environment, a backup, recordings, downloaded source archives, private keys or model files.

## Verification history

The original browser suite ran 39 cases across three engines. The expanded suite added late permission cancellation, session-only storage backup and keyboard interaction. A later regression checks the alpha values in an edited garment and its saved pixels. GitHub's runner supports the full unpacked extension, which a restricted local browser profile could not launch. A subsequent check exposed a startup race before extension timers were available. Use the current host-side readiness check. Preserve the test that stops a separate server before reload. A late cache progress event must never mask offline readiness.

Offline model evaluation uses a checksum-verified public pose example and a moving canvas. This exercises the actual detector with a synthetic source. The Studio transport tests use a fixture. The separate [eight-step CPU test](docs/BENCHMARKS.md) produced one 576 × 864 PNG in 2,055.7 seconds using an upstream garment photo of a second wearer. The shirt transferred but some surrounding details changed. The adapter assumes a flat lay. A representative flat-lay evaluation and UI-preset timings are pending. Do not infer phone frame rates, native camera behavior or photo fidelity from any of these checks.

## Next tasks in order

1. Review [the current checks](https://github.com/Abhilashchary/DrapeFree/pull/1/checks) and resolve any reproducible failure. Keep the extension test independent of a live store. Inspect service worker activation, camera release, clip playback and downloads on a physical budget Android and iPhone first. Compare native Safari and Chrome with the recorded headless behavior. Add a dated device matrix and rerun the regression suite for any fix.
2. Measure device memory and temperature under a five-minute session. Use the [benchmark method](docs/BENCHMARKS.md) and separate measured renderer latency, detector latency, user-perceived latency and sustained FPS. Consider a non-WebGL detector only after a proper weight and latency review. Headless Firefox without WebGL2 currently uses manual fit.
3. Exercise still generation at 20, 30 and 50 steps with licensed flat-lay tops, bottoms and one-pieces. Test cancellation and out-of-memory recovery with a real process. Check face, body, print, sleeve edges and silhouettes independently. Keep the socket filter required. Document a portable equivalent before adding another Studio OS.
4. Compare edited masks, articulated sleeves and overlap on varied garments. Follow the [regional garment protocol](docs/GARMENTS.md). No dedicated saree or dupatta drape, 3D sizing, back-view reconstruction or generative video is implemented.
5. Before distributing binaries, confirm model and native dependency rights independently and add platform-specific wheel hashes. No results, upstream examples, CDN-dependent app assets or restricted research checkpoints belong in Git.
6. Once reviewed and merged, update checkout commands and the static Studio guide link in static/index.html to the durable default branch. For a second hosting option, enable the manual public Pages workflow only if desired. Test direct HTTPS camera access and offline installation at the deployed origin. Keep the independent loopback build working.

Preserve zero paid runtime dependencies, no account requirement and the user's ability to process locally without artificial usage limits. Keep changes in small branches with tests and release notes. See [the roadmap](ROADMAP.md) for longer-term work.
