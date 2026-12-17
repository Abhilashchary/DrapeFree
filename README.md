# DrapeFree

**Try anything. Pay nothing. Stay private.**

A mobile-first fitting room that runs locally. Try a piece on an illustrated model, a photo or a live camera feed. Save a look, plan a date and back up your wardrobe. No account, ads, credits, subscriptions, application watermarks or paid API. The core works without Python or a dedicated GPU.

**Preview · 0.1.0** — Live fitting uses a tracked **2D garment cutout**. It cannot remove existing clothing, measure fit or model fabric physics. [Studio](studio/README.md) is a separate local installation for generating a single image with FASHN. Generative video is not included.

## Run locally

Use a current desktop browser and Node.js 24 with npm. From a clean folder, run the following commands in Terminal or PowerShell.

~~~sh
git clone --branch feature/local-fitting-room https://github.com/Abhilashchary/DrapeFree.git
cd DrapeFree
npm run setup
npm start
~~~

If you downloaded the branch ZIP, extract it and open a terminal in the folder containing package.json. Start at the setup command. The setup script runs npm ci and the TypeScript build. The first build needs internet for the pinned npm packages and a 5.8 MB verified Google pose model. Keep the terminal open, then go to [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Stop with Ctrl+C.

The server binds to your own computer. Opening a file directly or visiting a laptop's private IP over ordinary HTTP from a phone will not provide a secure camera origin. For phones, use a trusted HTTPS deployment. See [installation and troubleshooting](docs/INSTALL.md).

## First fitting

1. Select a starter piece. Choosing a new top replaces the old one. A bottom and outer layer can be worn together with a top. A dress replaces top and bottom.
2. Choose **Use photo** for a still or **Start camera** for a live preview. Stand facing the camera with your shoulders and hips visible. Allow camera access only if you want to. Use **Flip** on a compatible device. Stop the camera before leaving the tab.
3. Choose **Add garment**, drop a file or paste an image. A transparent PNG or a front-facing flat lay on a contrasting, plain background works best. Review the cutout and lower background removal if detail disappears. Zero preserves the background. To erase stray edges or bring back a missing patch, open **Touch up edges** and drag over the preview. Check name, category and collection, then choose **Add & try on**.
4. Select a worn layer, drag the garment, or adjust its size, opacity, horizontal and vertical position, length and hue. **Reset** affects only the selected layer. The split-view icon toggles the original. Expand for full screen.
5. Use **Snapshot** for a PNG, **Record** for a silent local video, or **Save outfit** for a reusable arrangement. Saved outfits contain garment settings and an optional date. Personal photos and camera frames are excluded.
6. In **Wardrobe**, search, filter by collection, compare two saved outfits on the sample model, or export a JSON backup. **Stylist** uses garment names, color rules, season and occasion. It does not send a prompt to a remote model.
7. Open **Settings** to select Lite, Balanced or experimental Motion, turn off body tracking or clear personal data. The moon toggles the theme. The **Sample** button discards the current photo or stream.

## What runs where

| Mode | Work performed | Typical use |
| --- | --- | --- |
| Auto | Picks Lite for devices reporting at most four logical cores or at most 4 GB device memory, otherwise Balanced | Default. A heuristic with manual override |
| Lite | Reduced canvas and tracking frames, lower render cap, 10 mesh strips | Budget devices and CPU-only machines |
| Balanced | Larger canvas, 32 strips, approximate forearm masks | Recent browsers with compatible graphics support |
| Motion | Bounded short-term landmark prediction and rotating sleeves on supported starter patterns | Experimental 2D motion. Does not generate video frames with diffusion |
| Manual | Drag, fit and layer even when pose detection is unavailable | Unsupported browsers, difficult poses, offline model failure |
| [Studio](studio/README.md) | Optional local PyTorch still generation using a separate process | Flat-lay tops, bottoms and one-pieces. One eight-step CPU test took about 34 minutes |

## Offline and privacy

For automatic tracking the browser needs WebAssembly and WebGL2, which can run using software graphics. If only page canvases support WebGL2, DrapeFree uses a smaller tracking image and runs less often. Without a graphics context, use the manual controls.

Open Settings and wait for **Offline files ready** before disconnecting. Then reopen the same address or installed PWA. Cached assets are separate from personal data. The browser may evict both. Keep a private backup. The browser app reads its own assets and performs pose inference on this device. The optional extension contacts a chosen image host. Only the separate loopback Studio UI can submit images to your own Python process.

## Develop and verify

~~~sh
npm ci
npx playwright install chromium
npm run check
~~~

For Linux CI dependencies use npx playwright install --with-deps chromium firefox webkit. See [tests](docs/TESTING.md) for multi-engine and benchmark commands, including download verification. Run npm run build again after editing, then close older app tabs for the service worker update.

- [Installation and recovery](docs/INSTALL.md) · [Studio](studio/README.md) · [Chrome and Edge extension](extension/README.md)
- [Design](ARCHITECTURE.md) · [Public feature comparison](docs/PARITY.md) · [Garment limitations](docs/GARMENTS.md)
- [Tests](docs/TESTING.md) · [Performance](docs/BENCHMARKS.md) · [Security and privacy](SECURITY.md) · [Dependency and model audit](docs/MODELS.md)
- [Roadmap](ROADMAP.md) · [Continuation notes](CONTINUATION.md) · [Contributing](CONTRIBUTING.md) · [Release history](CHANGELOG.md)

[Apache License 2.0](LICENSE) for DrapeFree. See [third-party notices](THIRD_PARTY_NOTICES.md) for external components. No affiliation with AnyWear or model publishers.
