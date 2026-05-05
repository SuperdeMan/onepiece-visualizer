from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
CHARACTERS_DIR = ROOT / "data" / "characters"
FACTIONS_PATH = ROOT / "data" / "factions.json"
AVATARS_DIR = ROOT / "public" / "avatars"
MANIFEST_PATH = AVATARS_DIR / "_placeholder-manifest.json"
SIZE = 256


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def pick_initials(character: dict[str, Any]) -> str:
    name_en = str(character.get("nameEn") or character["id"]).replace("-", " ")
    words = [part for part in name_en.replace(".", " ").split() if part]
    initials = "".join(word[0] for word in words[:2]).upper()
    return initials or character["id"][:2].upper()


def resolve_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        Path("C:/Windows/Fonts/arialbd.ttf"),
        Path("C:/Windows/Fonts/arial.ttf"),
        Path("C:/Windows/Fonts/segoeuib.ttf"),
        Path("C:/Windows/Fonts/segoeui.ttf"),
    ]
    for candidate in candidates:
        if candidate.exists():
            return ImageFont.truetype(str(candidate), size)
    return ImageFont.load_default()


def hex_to_rgb(value: str) -> tuple[int, int, int]:
    normalized = value.lstrip("#")
    return tuple(int(normalized[index : index + 2], 16) for index in (0, 2, 4))


def mix(a: tuple[int, int, int], b: tuple[int, int, int], ratio: float) -> tuple[int, int, int]:
    return tuple(round(a[index] * (1 - ratio) + b[index] * ratio) for index in range(3))


def luminance(rgb: tuple[int, int, int]) -> float:
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]


def draw_placeholder(character: dict[str, Any], faction_color: str, output_path: Path) -> None:
    base = hex_to_rgb(faction_color)
    top = mix(base, (255, 255, 255), 0.2)
    bottom = mix(base, (15, 23, 42), 0.35)
    image = Image.new("RGB", (SIZE, SIZE), top)
    draw = ImageDraw.Draw(image)

    for y in range(SIZE):
        ratio = y / (SIZE - 1)
        color = mix(top, bottom, ratio)
        draw.line([(0, y), (SIZE, y)], fill=color)

    ring = mix(base, (255, 255, 255), 0.55)
    draw.ellipse((36, 28, 220, 212), outline=ring, width=5)
    draw.ellipse((52, 44, 204, 196), outline=mix(base, (0, 0, 0), 0.2), width=2)

    initials = pick_initials(character)
    font = resolve_font(80 if len(initials) <= 2 else 62)
    box = draw.textbbox((0, 0), initials, font=font)
    text_width = box[2] - box[0]
    text_height = box[3] - box[1]
    text_color = (255, 255, 255) if luminance(base) < 150 else (17, 24, 39)
    draw.text(
        ((SIZE - text_width) / 2, (SIZE - text_height) / 2 - 10),
        initials,
        font=font,
        fill=text_color,
    )

    label_font = resolve_font(22)
    label = character["id"][:18]
    label_box = draw.textbbox((0, 0), label, font=label_font)
    draw.text(
        ((SIZE - (label_box[2] - label_box[0])) / 2, 218),
        label,
        font=label_font,
        fill=text_color,
    )

    image.save(output_path, "WEBP", quality=86, method=6)


def main() -> None:
    AVATARS_DIR.mkdir(parents=True, exist_ok=True)
    factions = {faction["id"]: faction for faction in load_json(FACTIONS_PATH)}
    characters = [
        load_json(path)
        for path in sorted(CHARACTERS_DIR.glob("*.json"))
    ]

    generated: list[str] = []
    skipped_existing: list[str] = []
    for character in characters:
        output_path = AVATARS_DIR / f"{character['id']}.webp"
        if output_path.exists():
            skipped_existing.append(character["id"])
            continue

        faction_id = character.get("factions", [""])[-1]
        faction_color = factions.get(faction_id, {}).get("color", "#64748b")
        draw_placeholder(character, faction_color, output_path)
        generated.append(character["id"])

    manifest = {
        "kind": "generated-placeholder-avatars",
        "reason": "Fandom pages are currently blocked by Cloudflare challenge in this environment.",
        "generatedCount": len(generated),
        "skippedExistingCount": len(skipped_existing),
        "generated": generated,
        "skippedExisting": skipped_existing,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
