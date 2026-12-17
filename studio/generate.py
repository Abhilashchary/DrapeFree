"""Run DrapeFree Studio locally. No socket, uploads or model downloads."""
import argparse
import os
import sys
import time
from pathlib import Path

from isolation import isolate_inference
from prepare import ROOT, ensure_files


def read_image(path):
    if path.stat().st_size > 12 * 1024**2:
        raise ValueError("Image exceeds 12 MiB")
    return checked_image(path)


def checked_image(source):
    from PIL import Image, ImageOps
    with Image.open(source, formats=["PNG", "JPEG", "WEBP"]) as im:
        if im.width * im.height > 20_000_000 or max(im.size) > 8192 or getattr(im, "n_frames", 1) != 1:
            raise ValueError("Use a still image up to 20 MP and 8192 pixels per edge")
        image = ImageOps.exif_transpose(im).convert("RGBA")
        background = Image.new("RGB", image.size, "white")
        background.paste(image, mask=image.getchannel("A"))
        return background


def run(person, garment, category, steps, seed):
    ensure_files()
    import onnxruntime
    onnxruntime.disable_telemetry_events()
    os.environ["MPLCONFIGDIR"] = str(ROOT / "mpl")
    sys.path.insert(0, str(ROOT / "source"))
    from fashn_vton import TryOnPipeline
    pipe = TryOnPipeline(weights_dir=str(ROOT))
    return pipe(person_image=person, garment_image=garment, category=category,
                garment_photo_type="flat-lay", segmentation_free=True,
                num_timesteps=steps, seed=seed).images[0]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("person", type=Path)
    parser.add_argument("garment", type=Path, help="Flat-lay garment on a plain background")
    parser.add_argument("category", choices=["tops", "bottoms", "one-pieces"])
    parser.add_argument("output", type=Path)
    parser.add_argument("--steps", type=int, choices=range(1, 51), default=30, metavar="1..50")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    if args.output.suffix.lower() != ".png" or args.output.exists():
        parser.error("Choose a new .png output path")
    isolate_inference()
    start = time.monotonic()
    result = run(read_image(args.person), read_image(args.garment), args.category, args.steps, args.seed)
    with args.output.open("xb") as out:
        result.save(out, format="PNG")
    print(f"Wrote {result.size} in {time.monotonic() - start:.1f}s")
