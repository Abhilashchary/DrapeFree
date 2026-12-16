"""Install pinned upstream code and weights locally. Never run on a user request."""
from hashlib import file_digest
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile
import os


ROOT = Path(os.environ.get("DRAPEFREE_HOME", Path(__file__).resolve().parents[1] / ".cache/studio"))
REV = "194a30deb69ebf9acc445a13a8695a0d85aa16ea"
POSE = "https://huggingface.co/fashn-ai/DWPose/resolve/548b5df25b84d9f4aac0611dfa1c2a7a12f15571/"
FILES = {
    "fashn.zip": (f"https://codeload.github.com/fashn-AI/fashn-vton-1.5/zip/{REV}",
                  "81ba358558f2d9ec631b6091b21c647f829894d2042e134fb684969376248945"),
    "model.safetensors": ("https://huggingface.co/fashn-ai/fashn-vton-1.5/resolve/b56146615d758bcdfa0af3083b567c459ac8cde5/model.safetensors",
                          "d6cd38286885bc29fa487ea9383f80ffeb95862e7747c630d42c5d3c05bdd35a"),
    "dwpose/dw-ll_ucoco_384.onnx": (POSE + "dw-ll_ucoco_384.onnx",
                                    "724f4ff2439ed61afb86fb8a1951ec39c6220682803b4a8bd4f598cd913b1843"),
    "dwpose/yolox_l.onnx": (POSE + "yolox_l.onnx",
                            "7860ae79de6c89a3c1eb72ae9a2756c0ccfbe04b7791bb5880afabd97855a411"),
}


def verify(path, digest):
    with path.open("rb") as stream:
        if file_digest(stream, "sha256").hexdigest() != digest:
            raise ValueError(f"Checksum mismatch. Remove {path} and rerun setup.")


def ensure_files(download=False):
    for name, (url, digest) in FILES.items():
        path = ROOT / name
        if not path.is_file() and download:
            print("Fetching", name, flush=True)
            path.parent.mkdir(parents=True, exist_ok=True)
            temp = path.with_suffix(".part")
            with urlopen(url, timeout=180) as response, temp.open("wb") as stream:
                total = int(response.headers.get("Content-Length", 0))
                while chunk := response.read(1024 * 1024):
                    stream.write(chunk)
                    if stream.tell() % (16 * 1024**2) == 0:
                        print(f"  {stream.tell() // 1024**2} MiB", f"of {total // 1024**2} MiB" if total else "", flush=True)
            verify(temp, digest)
            temp.replace(path)
        else:
            verify(path, digest)


def install():
    # This exact revision returns both input images unchanged when both masks
    # are disabled. Remove the unconditional parser import and inference too.
    notice = "# Modified by DrapeFree. Flat-lay, segmentation-free inference only.\n"
    with ZipFile(ROOT / "fashn.zip") as archive:
        prefix = f"fashn-vton-1.5-{REV}/"
        for name in archive.namelist():
            rel = name.removeprefix(prefix + "src/")
            if not rel.startswith("fashn_vton/") or not rel.endswith(".py"):
                continue
            if rel.endswith(("/agnostic.py", "/masks.py")):
                continue
            source = archive.read(name).decode()
            if rel == "fashn_vton/preprocessing/__init__.py":
                source = notice + "from .transforms import AspectPreserveResize, ResizePad\n"
            if rel == "fashn_vton/pipeline.py":
                source = source.replace("from fashn_human_parser import CATEGORY_TO_BODY_COVERAGE, FashnHumanParser", "")
                source = source[:source.index("from .preprocessing import")] + (
                    "from .preprocessing import AspectPreserveResize, ResizePad\n"
                ) + source[source.index("from .tryon_mmdit import"):]
                source = source.replace("        self._setup_hp_model()", "")
                source = source[:source.index("    def _setup_hp_model")] + source[source.index("    @torch.inference_mode()"):]
                source = notice + source[:source.index("        # Human parsing")] + (
                    '        if not segmentation_free or garment_photo_type != "flat-lay":\n'
                    '            raise ValueError("Only flat-lay, segmentation-free mode is installed")\n'
                    '        ca_image, garment_image_processed = person_image_np, garment_image_np\n'
                ) + source[source.index("        # Resize/pad for model input"):]
                if "fashn_human_parser" in source:
                    raise RuntimeError("Unexpected upstream parser dependency")
            destination = ROOT / "source" / rel
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(source, encoding="utf-8")
        (ROOT / "source/LICENSE").write_bytes(archive.read(prefix + "LICENSE"))


if __name__ == "__main__":
    ensure_files(download=True)
    install()
    print("Studio weights verified. Local source in", ROOT / "source")
