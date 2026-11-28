"""Build the overview thumbnail sheet from decoded, local portraits."""
from __future__ import annotations

import hashlib
import json
import os
import tempfile
from io import BytesIO
from pathlib import Path

from PIL import Image, features

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
PUBLIC = ROOT / "public"
TILE = 64
COLUMNS = 16


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def replace_file(path: Path, data: bytes) -> None:
    if path.is_file() and path.read_bytes() == data:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        temporary = Path(tmp.name)
        tmp.write(data)
    try:
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def build_atlas() -> None:
    if not features.check("webp"):
        raise RuntimeError("Pillow needs WebP support.")
    characters = [read_json(path) for path in (DATA / "characters").glob("*.json")]
    arcs = {a["id"]: a["order"] for a in read_json(DATA / "arcs.json")}
    periods = read_json(DATA / "portrait-variants.json")
    paths = sorted({c["avatar"] for c in characters} | {v["path"] for v in periods})
    slots = {path: i for i, path in enumerate(paths)}
    rows = (len(paths) + COLUMNS - 1) // COLUMNS
    sheet = Image.new("RGBA", (COLUMNS * TILE, rows * TILE))
    digest = hashlib.sha256()
    for i, path in enumerate(paths):
        if not path.startswith("/avatars/") or ".." in Path(path).parts:
            raise ValueError(f"Invalid portrait path: {path}")
        raw = (PUBLIC / path[1:]).read_bytes()
        with Image.open(BytesIO(raw)) as image:
            image.load()
            rgba = image.convert("RGBA")
            if image.format != "WEBP" or image.size != (256, 256) or not rgba.getbbox():
                raise ValueError(f"Unusable 256×256 WebP: {path}")
            tile = rgba.resize((TILE, TILE), Image.Resampling.LANCZOS)
            sheet.paste(tile, ((i % COLUMNS) * TILE, (i // COLUMNS) * TILE))
        digest.update((path + "\0" + hashlib.sha256(raw).hexdigest() + "\n").encode("utf-8"))
    variants = {}
    for item in periods:
        variants.setdefault(item["id"], []).append({"through": arcs[item["throughArc"]], "tile": slots[item["path"]]})
    for entries in variants.values():
        entries.sort(key=lambda item: item["through"])
    encoded = BytesIO()
    sheet.save(encoded, "WEBP", quality=82, method=6)
    image_bytes = encoded.getvalue()
    manifest = {
        "tileSize": TILE, "columns": COLUMNS, "rows": rows,
        "imageHash": hashlib.sha256(image_bytes).hexdigest(),
        "inputHash": digest.hexdigest(), "paths": paths,
        "variants": dict(sorted(variants.items())),
    }
    replace_file(PUBLIC / "avatars/atlas/overview.webp", image_bytes)
    replace_file(DATA / "portrait-atlas.json", (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
    print(f"Built {len(paths)} portrait thumbnails ({len(characters)} characters, {len(periods)} period images).")
