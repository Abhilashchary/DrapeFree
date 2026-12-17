# Studio on your own computer

Studio generates one image at a time with FASHN VTON 1.5. The default PWA never contacts a Python service. Use a front-facing, clothed adult photo with consent and a **flat-lay garment** on a plain background. Use only images you may process. The adapter treats every garment as a flat lay. It cannot parse or mask a second wearer. Faces, logos, colors, body shape and patterns may change. The result is an estimate, not a size prediction.

An [eight-step CLI run](../docs/BENCHMARKS.md) took about 34 minutes on one shared CPU host. The UI offers 20–50 steps and can take considerably longer. Test the CLI with a small step count before committing to a long session.

## Install once

The target is x86-64 Linux with libseccomp.so.2 (libseccomp2 on Ubuntu), CPython 3.12 and CPU wheels. Inference requires the Linux network filter. The browser app runs independently. Plan for several GB of disk and ample free RAM. About 2.29 GB is model data alone. Start with 16 GB system RAM if possible, close other heavy apps, and expect long waits on CPU. This is planning guidance, not a measured minimum. Studio does not currently run natively on Windows or macOS. ARM, CUDA and other torch builds are unverified. No phone needs to install Studio.

From the repository root after building the PWA, use a fresh virtual environment. Install the two CPU wheels from PyTorch's own index first. The second step resolves the remaining exact pins from PyPI.

~~~sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install --no-deps --index-url https://download.pytorch.org/whl/cpu torch==2.14.1+cpu torchvision==0.29.1+cpu
python -m pip install -r studio/requirements-cpu.txt
python -m pip check
python studio/prepare.py
python studio/test_studio.py -v
~~~

The installer checks SHA-256 before extracting Python files or accepting weights. The fixed source revision and three model digests are in [prepare.py](prepare.py). Keep the generated source and weights in a private directory you control. The installer modifies only its downloaded copy to remove the segmentation path, including the separate human parser, and leaves the upstream license there. It never installs the upstream package's default GPU runtime. Do not install an arbitrary checkpoint. For offline reuse keep the virtual environment, the application build and the complete .cache/studio directory. Set DRAPEFREE_HOME to use a different trusted model directory for all commands. A partial download leaves a .part and is restarted on retry.

## Use the local interface

~~~sh
python studio/serve.py
~~~

Open [the Studio server](http://127.0.0.1:4174/) on **this same computer**. The exact address matters for access control. This is a separate browser origin from the normal preview. Use a wardrobe backup to move pieces between origins. Choose **Use photo**, import or select one garment, then open **Studio · local AI** at the bottom. Set steps and choose **Generate locally**. One selected item is sent to the process on your own computer along with a resized copy of your photo. Only that local button sends an image to the loopback service. The remote public demo cannot call it.

The server creates a fresh child for each job. The child blocks new sockets before loading the model, turns off ONNX Runtime telemetry and verifies its weights. A failed filter setup cancels inference. The CLI installs the same filter. Keep the tab active during the run. Closing the dialog requests cancellation. The server stops jobs after five minutes without a status poll. A successful poll consumes the in-memory result. Save the PNG before closing the dialog. If Studio runs out of memory, quit the server and use the standard PWA. Stop the server with Ctrl+C. Do not expose this single-user utility through a public address, reverse proxy or tunnel. See [security notes](../SECURITY.md).

## Use files directly

~~~sh
python studio/generate.py person.jpg garment.png tops result.png --steps 20
~~~

Use tops for shirts or jackets, bottoms for trousers and skirts, and one-pieces for dresses. Choose a new output filename. The CLI accepts 1–50 steps with a default of 30 and a seed of 42. Very low step counts are only useful for integration testing. Load your original photo and the resulting PNG in the PWA's Studio dialog to compare. The CLI reads local files only.

## Scope

The [upstream pipeline](https://github.com/fashn-AI/fashn-vton-1.5/tree/194a30deb69ebf9acc445a13a8695a0d85aa16ea) calls a parser even when both masking operations are disabled. With flat-lay and segmentation-free mode, both functions return the original arrays. The installer specializes this exact revision for that path, bypasses unused parsing and rejects different modes. The NVIDIA-licensed parser weights are neither required nor downloaded. This is an independent adaptation. No output equivalence study has been performed. Re-audit every upstream change before updating the patch or pins.
