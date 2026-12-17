# Security and privacy review

Review period 16–17 December 2026, version 0.1.0. This is a source, configuration and dependency review with boundary tests. It does not establish that every library, host or device is secure.

## Reporting

Use the repository's Security tab to report a vulnerability privately if that option is available. Otherwise request a private channel from the maintainer without disclosing exploit details. Include the commit, browser or Python version, impact and smallest safe reproduction. Never send a wardrobe backup, personal photo, access token or private product link. The current development branch receives fixes during this preview.

## Where data goes

| Operation | Data flow and controls | Residual risk |
| --- | --- | --- |
| Open and install | Static assets fetched from the chosen host. No app accounts, analytics, ad scripts or telemetry SDK. A scoped service worker caches a build only after SHA-256 checks. | The host sees ordinary requests and can change future builds. File hashes cannot protect against a compromised host that replaces the verifier. Use a trusted origin or serve your own build. |
| Fit or record | Opt-in video only. Local canvas and worker process frames. The stream stops on source replacement, navigation out of the fitting room and document hide. Results download on user action. | A shared display, browser extension, browser history, OS backup service or synced downloads folder can disclose sensitive content. Stopping a recording can save a clip. |
| Load an image | Validate file signature and header dimensions before decoding. JPEG, WebP and PNG only, up to 12 MiB, 20 MP and 8192 pixels per edge. Browser imports need at least 8 pixels per edge. Re-rasterize into controlled canvases. Never inject arbitrary user SVG or HTML. | This relies on current decoders. Unexpected metadata, animated variants or adversarial images can still consume resources. Use trusted stills and current browsers. |
| Save and restore | IndexedDB stores local garments and looks. Preference flags use localStorage. Versioned JSON restore checks names, IDs, layer references, ranges, dimensions and PNG contents before confirmation. Limits are 60 personal items, 100 looks and a 40 MiB backup. | Local data and JSON files are unencrypted. A garment image may itself reveal a person. Browser storage can be cleared or evicted. Avoid concurrent edits in two tabs. |
| Extension | A context menu shares a short-lived token with an exact top-level loopback URL. One pending image at a time. Only HTTPS, credential-free CORS, no referrer, no redirects, 20 s timeout and 12 MiB cap. Review before saving. | The image host receives a request. The extension rejects IP literals and localhost but cannot guarantee that a hostname resolves to a public IP. Choose trusted sites. A malicious local server on port 4173 could receive the image. |
| Studio | Optional service binds to 127.0.0.1:4174 only. Strict Host, Origin, JSON, length and job header checks. No CORS grants. A UUID identifies a single in-memory job. No user-supplied filesystem paths in HTTP. Child returns bytes by private pipe. | This utility is for one trusted user. It has no account authentication, does not defend against a hostile local process and is unsuitable for public exposure. A client with local privileges can forge HTTP headers. |

The app's content security policy restricts scripts, connections, styles and workers to the same origin, permits local image data and allows WebAssembly compilation. The loopback servers block framing. Check hosted response headers separately. The local Node server handles GET only and serves the trusted dist directory. Never put user files or symlinks in that directory.

## Studio boundaries

Only the local Studio UI sends a photo and one garment to the local process after the user chooses generation. POST bodies are limited to 15 MiB. The server checks categories, step counts and decoded dimensions, accepts a single job and drops it after five minutes without a poll. The output is consumed once. No automatic photo cache, face database or image logging. A crash or swap file may leave traces. The command-line tool reads and writes the explicit local paths provided by its operator.

An early run was stopped because of a possible telemetry connection during dependency initialization. The destination and payload were not established. The current Linux worker and CLI use [libseccomp](studio/isolation.py) to deny new sockets, network operations and io_uring setup before loading inference libraries. The filter is inherited by newly created threads. ONNX Runtime telemetry is explicitly disabled. If filter setup fails the job stops. Tests attempt to create IPv4, IPv6 and Unix sockets without contacting a host. This control is specific to inference. The trusted parent serves loopback HTTP and the separate installer needs network access. It is not a general sandbox for untrusted Python, model code or existing file descriptors.

The installer verifies the upstream archive and three model files against pinned digests. Inference rechecks those files. Keep the extracted Python source and virtual environment in a directory writable only by you. Do not substitute an unknown checkpoint, dependency wheel or edited source. Review the [model inventory](docs/MODELS.md) before redistribution.

## Checks and remediation

- npm audit reported zero known findings across the lockfile's 15 dependency entries. The public CI runs npm ci with install scripts disabled and fails on high or critical audit findings. Actions use full commit pins. Pull requests have read-only repository access.
- During selection, the audit of torch 2.8.0 returned nine findings. The Linux CPU pins were upgraded to torch 2.14.1+cpu and torchvision 0.29.1+cpu. A fresh environment passed dependency consistency checks. The final pip-audit scan covered 29 exact versions with no reported vulnerabilities or skipped entries. The two local wheel suffixes were removed **only in the advisory query** to match PyPI base versions. This does not verify the contents of the publisher's CPU builds, native codecs, WASM, browser or OS libraries.
- [Automated checks](docs/TESTING.md) cover malformed inputs, camera and model failures, local export, restore and deletion, request boundaries, cancellations, import confirmation and offline use. No formal penetration test or mobile hardware audit has been conducted.

To repeat the package checks, run npm audit and the following commands in a separate audit environment with pip-audit installed. The command creates a temporary advisory list inside the ignored build cache.

~~~sh
mkdir -p .cache
sed 's/+cpu$//' studio/requirements-cpu.txt > .cache/audit-versions.txt
pip-audit --no-deps --disable-pip -r .cache/audit-versions.txt
~~~

Review new advisories, install cleanly, retest and document any unresolved risks before publishing a new build. Python packages are version-pinned. A platform-specific hashed wheel lock is still pending.

## Erasure

Use Settings → Clear local wardrobe and settings on each origin. To remove installed code and cached models, clear the browser's site data and uninstall the PWA. Stop Studio and remove the trusted model directory and virtual environment separately. Remove saved photos, recordings and backups wherever you stored or synchronized them. Uninstall the optional extension to clear its state.
