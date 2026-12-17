# Installation and recovery

## Desktop

Install Node.js 24 and Git, or download the development branch ZIP to avoid Git. On Windows use PowerShell or Command Prompt. On macOS and Linux use a terminal. Open the directory containing package.json. The application source is maintained on the feature/local-fitting-room branch for review.

~~~sh
npm ci
npm run build
npm start
~~~

Node.js 24.24.0 and npm 11.21.3 were used for local verification. The single command npm run setup performs the first two steps. No global npm packages are needed. The server offers only the dist directory, binds to 127.0.0.1 and defaults to port 4173. If the port is busy, stop the prior process. For a different port, set PORT before npm start. The extension expects the default. Browser storage is specific to the full origin including the port.

## Mobile, tablet and offline

Host the entire dist folder on a static HTTPS origin under your control. Retain paths and serve JS/MJS as JavaScript and WASM as application/wasm. Do not rewrite JS, HTML, icons or model bytes on the server. Integrity checks reject altered offline files. Relative paths support a GitHub project subdirectory. For GitHub Pages, enable the GitHub Actions source in repository Pages settings after merging. Run the manual Pages workflow on main. No publishing occurs through the workflow during a pull request.

On Android, visit the HTTPS site and use the browser's Install or Add to Home screen action. On iPhone and iPad, open it in Safari and use Share, then Add to Home Screen where offered. On desktop use the browser's install option or bookmark it. Availability and wording vary. First visit transfers the app, illustrations, local WASM variants and pose model. Wait in Settings for offline readiness. Reload once while connected. Test offline before travel. Apps with restricted storage may lose caches.

For an offline desktop installation, copy dist and scripts/serve.mjs together while keeping this directory structure. With Node installed, run node scripts/serve.mjs from the parent. No npm download is needed to serve the prebuilt output. To rebuild offline retain the original node_modules on a compatible OS and architecture, package lock, source and .cache/pose.task. Do not copy an entire browser profile between devices.

## Data and updates

Use Wardrobe → Back up to save personal garment PNGs and looks in JSON. Recovery checks version, sizes, supported categories, settings and image payloads before asking to replace the local wardrobe. A restore replaces all current items. The file is unencrypted. Settings, sample assets, local model files, photos and videos are excluded. Keep personal images out of public bug reports and Git commits.

For an update, export first, pull the intended revision, rerun setup, restart the server, and close all open DrapeFree tabs after the update finishes downloading. Cache identifiers derive from file contents. The active app remains usable while a replacement is installed. Settings → Clear removes wardrobe data and preferences for this origin. Browser site-data controls remove the entire installation, including service workers. Delete downloaded files, Studio weights and backups separately.

## Common problems

| Symptom | Recovery |
| --- | --- |
| Camera denied, absent or busy | Use the photo button, check browser permissions, close competing apps and use HTTPS or the exact loopback address. On a single-camera computer Flip may fail. |
| Model unavailable or no landmarks | Keep shoulders visible and well lit. Check for browser WASM and WebGL2 support. Reduced tracking on page means an offscreen worker is unavailable. The controls may pause briefly on first detection. Use manual fit or turn tracking off. A CPU delegate can still need browser graphics APIs. |
| Slow preview or warm device | Choose Lite, reduce background apps, close unused camera sessions and turn tracking off if needed. No temperature sensor is read. |
| Image import fails | Export one still JPEG, PNG or WebP below 12 MiB, 20 MP and 8192 px per dimension. Avoid HEIC, SVG, animation and very thin crops. |
| Cutout loses detail | Set removal to zero, use the Restore brush or prepare a transparent PNG. Handbags, garment photos on people and complex backgrounds are unreliable. |
| Storage full | Export the wardrobe. Remove unused pieces and check available browser storage. Private browsing can prevent persistence. |
| Model checksum fails | Remove only .cache/pose.task and rebuild from the pinned upstream URL. Never change a hash to make a failed check pass. |
| Offline install interrupted | Reconnect, free storage and reload. A partially populated cache does not become the active version. |
| Video won't play | Check the extension and use a player supporting WebM, MP4 or Motion JPEG AVI. Camera clips have no audio. Allow browser downloads and keep clips short. |
| Studio won't start | Verify the separate Python environment, checksum checks and available memory. Use the regular PWA or manual comparison on unsupported computers. |
