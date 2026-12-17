# Roadmap

The preview combines working local fitting with a separate experimental still generator. Future changes must keep the browser path usable without Python, an account, a payment, external inference, or dedicated graphics.

## 1. Establish a device support baseline

- Measure the camera and offline flows on a budget Android, a second Android, an iPhone, an iPad and integrated-graphics Windows, Linux and macOS machines. Publish the OS and browser versions, dimensions, pose initialization, warm median and p95, draw rate, dropped poses, peak memory and five-minute sustained performance. Record failed runs too.
- Explore CPU tracking for browsers without any WebGL2 context. Compare page-only WebKit tracking against a worker on physical devices. Verify native camera capture and codec support before advertising device compatibility.
- Test screen readers, focus order, 200% zoom, high contrast, touch targets and portrait-to-landscape changes. Review every dialog on a small screen.
- Use a controlled extension fixture in both Chrome and Edge, then try stores that explicitly allow image import. Retain manual import for restrictive sites.

## 2. Improve clothing quality

- Measure mask boundaries before and after brush correction on a rights-cleared set of light, patterned and low-contrast garments. Keep transparent PNG support.
- Compare tracking errors for tilted shoulders, raised arms, loose clothing and partial visibility. Add explicit sleeve anchor editing for uploaded garments before promising articulated motion.
- Validate kurtas, kurtis, sherwanis, lehengas and Western garments separately. Treat saree folds and dupatta routing as distinct draping work.
- Investigate a body-region model only after a license and size review. Compare latency, storage and power against the current CPU renderer.

## 3. Validate generation and maintainability

- Benchmark the 20, 30 and 50-step settings on the supported Linux stack with multiple consenting people, tops, trousers and dresses. Assess identity, print fidelity, seams and body outline independently. Retain failures in the evaluation.
- Support an additional local adapter only when the code, weights and data terms are documented, and compare real CPU cost. Evaluate smaller, quantized and video models separately. No generative Motion label before measured temporal consistency and throughput justify it.
- Produce hashes for a platform-specific Python wheel set, review native dependency notices and maintain a tested upgrade path from backup version 1. Consider additional OS isolation mechanisms before porting Studio.
- Provide an optional self-hostable release archive with provenance and hashes after validating the merge and redistribution terms. No required public hosting service.
