# Measurements and limitations

16–17 December 2026 · development preview. These measurements describe the machines used. They do not establish a minimum device, camera frame rate, fit accuracy or a comparison with AnyWear.

## Offline browser pose and drawing

[Run the benchmark](TESTING.md) using [the test source](../tests/benchmark.spec.mjs). The source is a single checksum-verified public pose fixture. The test loads the application, waits for offline readiness, disconnects Chromium, reloads and times an initial photo through the UI. It then creates a new worker and moves the fixture two pixels per frame for 15 frames at 512 × 342. All frames must return 33 landmarks. The shoulder should move in the same direction by more than 0.02 of the image width. The expected displacement for a perfectly translated point is 28 / 512, about 0.0547.

A separate loop draws the Breton knit at 1000 × 667 with Balanced mesh and forearm handling. It reads back one pixel on each of 50 draws to include actual completion. It excludes camera exposure, frame transfer, display presentation, recording and pose detection. Detector timings exclude worker initialization and communication. Photo time includes file selection, decode, worker setup, cached model loading, detection and the UI assertion.

| Measured run | First photo | First video call | Warm detection median / p95 | Draw median / p95 | Shoulder travel |
| --- | ---: | ---: | ---: | ---: | ---: |
| Linux development host, original worker | 1,978 ms | 477.7 ms | 61.8 / 159.3 ms | 8.7 / 11.5 ms | 0.0544 |
| [GitHub Ubuntu 24.04 runner](https://github.com/Abhilashchary/DrapeFree/actions/runs/50046843014), original worker | 890 ms | 208.9 ms | 24.5 / 28.2 ms | 4.1 / 4.9 ms | 0.0551 |
| Linux development host, shared detector loader under CPU load | 3,204 ms | 1,590.1 ms | 125.7 / 428.8 ms | 12.8 / 147.0 ms | 0.0558 |
| [GitHub Ubuntu 24.04 runner](https://github.com/Abhilashchary/DrapeFree/actions/runs/50048525333), final browser build | 883 ms | 171.2 ms | 21.2 / 23.3 ms | 3.9 / 4.1 ms | 0.0550 |

The development host reported an AMD EPYC 7763, nine visible logical CPUs and about 9.7 GiB RAM. Chromium 141.0.7390.37 ran headless with software WebGL available and MediaPipe's CPU delegate. A separate CPU Studio inference was active during development runs. These are individual runs under variable load, not a controlled comparison between revisions. The hosted runner is a separate environment. A [subsequent CI check](https://github.com/Abhilashchary/DrapeFree/actions/runs/50048242236) with the shared loader measured 873 ms for the first photo, 253 ms for the first video call, 29.5 / 33.4 ms warm median / p95 detection and 4.8 / 5.0 ms draw median / p95. For 14 warm samples the reported median is sorted index 7 starting at zero and p95 is the highest observation. The drawing p95 is the 48th of 50. These sample sizes do not characterize rare stalls.

**Practical interpretation.** High CPU contention can cause substantial jitter. DrapeFree skips detection when a previous frame is pending and adapts the next interval. Close Studio or other heavy tasks before a live session. Use Lite or disable tracking if the interface becomes unresponsive. Display rate, thermal throttling and battery use need physical measurement. Converting detector latency to display FPS would overstate what was tested.

## Browser and storage costs

- The static build contained 34 files totalling 28,331,235 bytes uncompressed. This includes a 5,777,746-byte float16 pose model, both WASM variants and their loaders. Network compression, browser code caches, personal data and memory allocations vary. This is a sum of file sizes.
- The JavaScript for the detector is imported on demand. The offline installer caches both variants deliberately so no inference runtime is fetched from a CDN at use time.
- The browser on this host could use a worker in Chromium. Headless WebKit had WebGL2 on the page only. Its fallback tracked a moving source and a still without an available origin. Headless Firefox provided neither graphics path. Manual fitting remained available. These checks do not establish iOS or Android performance.

## Studio

The three downloaded model files total 2,294,813,897 bytes. The auxiliary source archive, Python, wheels, native libraries and working memory are additional. Studio is intended for still images only. Use [the installation guide](../studio/README.md). The initial 20-step evaluation on an earlier dependency set stopped after step 17 during a session interruption. No result or successful timing is attributed to that attempt.

### Completed CPU inference

A separate run on the pinned release stack produced a decodable 576 × 864 RGB PNG (524,607 bytes). The CLI measured **2,055.7 seconds, about 34 minutes 16 seconds**, from input processing through PNG output, including integrity checks and model initialization. The sampler reported 32 minutes 55 seconds. This was one run on the Linux development host described above. Other tests shared the machine. The inference process had socket restrictions enabled and used float32, CPython 3.12, torch 2.14.1+cpu, torchvision 0.29.1+cpu, ONNX Runtime 1.32.0 and eight OpenMP threads.

We used the two [upstream example files](https://github.com/fashn-AI/fashn-vton-1.5/tree/194a30deb69ebf9acc445a13a8695a0d85aa16ea/examples/data) in the verified archive, category tops, seed 42 and the eight-step CLI path. The adapter always runs in flat-lay, segmentation-free mode. **The example garment shows a shirt on a second person.** This is an out-of-scope stress case. It establishes that the real pipeline completed, not the quality of the recommended flat-lay input, an on-model parsing capability or a production quality level. The 20, 30 and 50-step UI presets remain unmeasured.

On visual review the white shirt became black with recognizable chest lettering. The seated pose, hat and general scene remained recognizable. The output altered the belt and waist area, tattoos, fingers, facial texture and background details. No identity, size or logo accuracy guarantee follows. Neither input nor output is distributed here. To reproduce after [Studio installation](../studio/README.md), use the following commands with a new PNG output path.

~~~sh
export OMP_NUM_THREADS=8 OPENBLAS_NUM_THREADS=1
python - <<'PYTHON'
from pathlib import Path
from zipfile import ZipFile
from studio.prepare import REV, ROOT, ensure_files
ensure_files()
with ZipFile(ROOT / "fashn.zip") as archive:
    for name in ("model.webp", "garment.webp"):
        with (ROOT / name).open("xb") as out:
            out.write(archive.read(f"fashn-vton-1.5-{REV}/examples/data/{name}"))
PYTHON
home="${DRAPEFREE_HOME:-.cache/studio}"
python studio/generate.py "$home/model.webp" "$home/garment.webp" tops "$home/check.png" --seed 42 --steps 8
~~~

## Next measurements

Use five cold starts and at least 300 warm frames in each mode per device. Record CPU, GPU, RAM, build, browser and OS. Report missing landmarks, visible alignment errors, frame age, detector time, delivered frame intervals, peak memory and temperature or power if an appropriate measurement is available. Repeat under heat after five minutes and during a recording. Use only rights-cleared test inputs and keep volunteer images local.
