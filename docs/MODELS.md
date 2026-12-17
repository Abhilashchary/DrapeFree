# Component and model review

Review date 2026-12-16. Code, weight rights, training data and redistributable assets are separate questions. Model cards are provenance evidence, not a legal determination. No personal image, training sample, third-party shopping photo, upstream example image or model binary is checked into this repository.

## Browser dependency inventory

| Component | Version or provenance | Decision |
| --- | --- | --- |
| [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE) | 0.10.35, npm lock integrity, Apache-2.0 | Copy JS and SIMD / non-SIMD WASM from the local install. Verified in Chromium. Retain LICENSE and notices in the distribution. |
| [Pose Landmarker Lite](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite) | Google float16 version 1, [upstream URL](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task), 5,777,746 bytes, Apache-2.0 per linked model card | Downloaded at build, verified before inclusion and again by the shared detector loader. SHA-256 59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a. Original pose training images and full releases are not distributed. |
| TypeScript | 5.9.3, Apache-2.0 | Compiler only |
| Playwright and test runner | 1.56.1, Apache-2.0 | Development only. Browser binaries have independent licenses and are never packaged. |
| Biome | 2.3.8, MIT OR Apache-2.0 | Lint and formatting only. Optional platform packages and npm integrity hashes are in the lockfile. |
| Test photo | [Google MediaPipe asset](https://storage.googleapis.com/mediapipe-assets/pose.jpg) | Optional benchmark download only. No redistribution assumed. SHA-256 checked by the test. |
| Graphics | DrapeFree SVG illustrations, CSS and generated local icon | Original project assets under Apache-2.0. No remote fonts or tracking pixels. |

## Still generation

| Component | Code and weights | Constraints |
| --- | --- | --- |
| [FASHN VTON 1.5](https://github.com/fashn-AI/fashn-vton-1.5) | [Code](https://github.com/fashn-AI/fashn-vton-1.5/blob/194a30deb69ebf9acc445a13a8695a0d85aa16ea/LICENSE) and [try-on weights](https://huggingface.co/fashn-ai/fashn-vton-1.5) declare Apache-2.0 | Optional CPU installation. Original data rights are not supplied with the code. The archive is verified before patching. No training or redistribution of datasets. |
| [DWPose ONNX assets](https://huggingface.co/fashn-ai/DWPose) | Mirror declares Apache-2.0 for DWPose. Helper uses only two pinned ONNX files. | The mirror is not the original author. Individual provenance of the YOLOX conversion, training annotations and upstream dataset permissions require further review before redistribution. No source or weights bundled. |
| [FASHN Human Parser](https://huggingface.co/fashn-ai/fashn-human-parser) | Inherits NVIDIA SegFormer terms, trained with proprietary data | Excluded. The fixed flat-lay/segmentation-free path has no use for the parser predictions. Do not infer permissive rights from the parent VTON license. |
| [CatVTON](https://huggingface.co/zhengchong/CatVTON) and [IDM-VTON](https://github.com/yisol/IDM-VTON#license) | CC BY-NC-SA 4.0 for stated code and checkpoints | Research references only. No integration or redistribution. Base models and DressCode / VITON-HD permissions would require separate review. |

All accepted Studio sources and model hashes are in [the installer](../studio/prepare.py). The [CPU environment](../studio/requirements-cpu.txt) pins the Linux Python 3.12 stack. Review of installed distribution metadata and license files found these groups.

- PyTorch and torchvision carry BSD and bundled third-party obligations including Apache and LLVM notices. ONNX Runtime and einops use MIT. safetensors and the OpenCV Python package include Apache terms. Review native codecs and FFmpeg licensing separately before shipping binaries.
- Pillow uses MIT-CMU. NumPy, fsspec, networkx, python-dateutil, SymPy, contourpy, MarkupSafe, Jinja2, kiwisolver, cycler and mpmath carry BSD-family and/or additional terms. NumPy includes third-party notices. Matplotlib has its own license.
- filelock, fonttools, setuptools and pyparsing use MIT. packaging offers Apache or BSD. tqdm carries MPL and MIT. flatbuffers and tzdata include Apache terms. protobuf is BSD-family and typing-extensions uses PSF terms.

The Linux inference process also uses the system [libseccomp](https://github.com/seccomp/libseccomp) shared library under LGPL-2.1 terms. It is not copied into DrapeFree. GitHub CI uses OpenSSL to create a temporary self-signed test certificate for an isolated Chromium profile. No private key is retained in the project.

This review does not clear every native transitive library, data source, trademark, privacy or commercial-use question. Install packages from their publishers, retain the notices and review redistribution separately. GitHub Actions references are pinned in workflow files and are not part of the runtime.

## Motion research

[CatV2TON](https://github.com/Zheng-Chong/CatV2TON) describes video diffusion workflows using CUDA and datasets such as ViViD and VVT. [Mobile-VTON](https://arxiv.org/abs/2603.00947) explores on-device image generation. Neither is evidence of low-latency continuous inference on a budget phone in a browser. We have not verified a compatible, permissively distributable checkpoint and execution path for either. The [MediaPipe image segmentation options](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter) offer person or body-region masks. A person mask alone cannot separate a particular product from a shop background. A general ONNX Runtime Web path would add another runtime and model family to test. The current browser cutout uses connected background color removal with a transparent PNG option.

Revisit these decisions only with reviewed licenses, measured latency distributions, consistent identity and pattern details, motion stability under rotation and an explicit fallback for unsupported devices.
