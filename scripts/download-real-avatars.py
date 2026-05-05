from __future__ import annotations

import json
import sys
import time
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from typing import Any

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
CHARACTERS_DIR = ROOT / "data" / "characters"
AVATARS_DIR = ROOT / "public" / "avatars"
FAILED_PATH = ROOT / "data" / "_failed.json"
SOURCES_PATH = AVATARS_DIR / "_sources.json"
API_URL = "https://onepiece.fandom.com/api.php"
DELAY_SECONDS = 1.5
SIZE = 256
USER_AGENT = "onepiece-visualizer-data-pipeline/0.1 (+local avatar import)"


TITLE_OVERRIDES = {
    "ace": "Portgas D. Ace",
    "akainu": "Sakazuki",
    "aokiji": "Kuzan",
    "beckman": "Benn Beckman",
    "bigmom": "Charlotte Linlin",
    "blackbeard": "Marshall D. Teach",
    "bonney": "Jewelry Bonney",
    "chopper": "Tony Tony Chopper",
    "cobra": "Nefertari Cobra",
    "corazon": "Rosinante",
    "doflamingo": "Donquixote Doflamingo",
    "dragon": "Monkey D. Dragon",
    "fujitora": "Issho",
    "garp": "Monkey D. Garp",
    "greenbull": "Aramaki",
    "hancock": "Boa Hancock",
    "hatchan": "Hatchan",
    "ivankov": "Emporio Ivankov",
    "jupiter": "Shepherd Ju Peter",
    "kid": "Eustass Kid",
    "kinemon": "Kin'emon",
    "kizaru": "Borsalino",
    "kuma": "Bartholomew Kuma",
    "law": "Trafalgar D. Water Law",
    "lucci": "Rob Lucci",
    "luffy": "Monkey D. Luffy",
    "mars": "Marcus Mars",
    "mihawk": "Dracule Mihawk",
    "moria": "Gecko Moria",
    "nusjuro": "Nusjuro",
    "oden": "Kozuki Oden",
    "rayleigh": "Silvers Rayleigh",
    "riku": "Riku Doldo III",
    "robin": "Nico Robin",
    "roger": "Gol D. Roger",
    "sanji": "Sanji",
    "saturn": "Jaygarcia Saturn",
    "sengoku": "Sengoku",
    "shanks": "Shanks",
    "shiryu": "Shiryu",
    "tama": "Tama",
    "usopp": "Usopp",
    "vivi": "Nefertari Vivi",
    "warcury": "Topman Warcury",
    "whitebeard": "Edward Newgate",
    "x-drake": "X Drake",
    "yasopp": "Yasopp",
    "zoro": "Roronoa Zoro",
}

@dataclass
class AvatarSource:
    title: str
    source_url: str
    width: int | None
    height: int | None


SOURCE_OVERRIDES = {
    "imu": AvatarSource(
        title="Imu Face Silhouette",
        source_url="https://static.wikia.nocookie.net/onepiece/images/5/5a/Imu_Face_Silhouette.png/revision/latest?cb=20240908022207",
        width=1677,
        height=1080,
    ),
    "kaya": AvatarSource(
        title="Kaya Anime Pre Timeskip Infobox",
        source_url="https://static.wikia.nocookie.net/onepiece/images/d/da/Kaya_Anime_Pre_Timeskip_Infobox.png/revision/latest?cb=20130710070622",
        width=1144,
        height=2412,
    ),
    "wyper": AvatarSource(
        title="Wyper Anime Pre Timeskip Infobox",
        source_url="https://static.wikia.nocookie.net/onepiece/images/a/a6/Wyper_Anime_Pre_Timeskip_Infobox.png/revision/latest?cb=20221123062252",
        width=1175,
        height=2001,
    ),
}


last_request_at = 0.0


def load_json(path: Path, fallback: Any = None) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return fallback


def write_json(path: Path, value: Any) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def wait_for_rate_limit() -> None:
    global last_request_at
    elapsed = time.monotonic() - last_request_at
    if elapsed < DELAY_SECONDS:
        time.sleep(DELAY_SECONDS - elapsed)
    last_request_at = time.monotonic()


def fetch_bytes(url: str) -> bytes:
    wait_for_rate_limit()
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "image/avif,image/webp,image/png,image/jpeg,text/html,application/json,*/*",
            "Accept-Language": "en-US,en;q=0.9,zh-CN;q=0.8",
        },
    )
    with urllib.request.urlopen(request, timeout=45) as response:
        return response.read()


def fetch_json(url: str) -> Any:
    return json.loads(fetch_bytes(url).decode("utf-8"))


def api_url(params: dict[str, str]) -> str:
    return f"{API_URL}?{urllib.parse.urlencode(params)}"


def query_avatar_by_title(title: str) -> AvatarSource | None:
    payload = fetch_json(api_url({
        "action": "query",
        "redirects": "1",
        "titles": title,
        "prop": "pageimages",
        "piprop": "original",
        "format": "json",
    }))
    pages = payload.get("query", {}).get("pages", {})
    for page in pages.values():
        original = page.get("original")
        if original and original.get("source"):
            return AvatarSource(
                title=page.get("title", title),
                source_url=original["source"],
                width=original.get("width"),
                height=original.get("height"),
            )
    return None


def opensearch_titles(term: str) -> list[str]:
    payload = fetch_json(api_url({
        "action": "opensearch",
        "search": term,
        "limit": "6",
        "namespace": "0",
        "format": "json",
    }))
    titles = payload[1] if isinstance(payload, list) and len(payload) > 1 else []
    return [
        title
        for title in titles
        if "/" not in title and "Disambiguation" not in title
    ]


def fallback_title_from_id(character_id: str) -> str:
    return " ".join(part.capitalize() for part in character_id.split("-"))


def title_candidates(character: dict[str, Any]) -> list[str]:
    candidates = [
        TITLE_OVERRIDES.get(character["id"], ""),
        character.get("nameEn", ""),
        fallback_title_from_id(character["id"]),
    ]
    return list(dict.fromkeys(candidate for candidate in candidates if candidate))


def resolve_avatar_source(character: dict[str, Any]) -> AvatarSource:
    override = SOURCE_OVERRIDES.get(character["id"])
    if override:
        return override

    errors: list[str] = []
    for title in title_candidates(character):
        try:
            source = query_avatar_by_title(title)
            if source:
                return source
        except Exception as error:  # noqa: BLE001 - keep trying fallbacks
            errors.append(f"{title}: {error}")

    for title in title_candidates(character):
        try:
            for result_title in opensearch_titles(title):
                source = query_avatar_by_title(result_title)
                if source:
                    return source
        except Exception as error:  # noqa: BLE001 - report all attempted sources
            errors.append(f"search {title}: {error}")

    detail = "; ".join(errors) if errors else "no pageimage found"
    raise RuntimeError(detail)


def trim_transparency(image: Image.Image) -> Image.Image:
    if image.mode not in ("RGBA", "LA"):
        return image.convert("RGBA")
    bbox = image.getbbox()
    return image.crop(bbox) if bbox else image


def crop_portrait_square(image: Image.Image) -> Image.Image:
    image = trim_transparency(image).convert("RGBA")
    width, height = image.size
    if width == height:
        return image
    if height > width:
        crop_height = width
        top = 0
        return image.crop((0, top, width, top + crop_height))
    crop_width = height
    left = round((width - crop_width) / 2)
    return image.crop((left, 0, left + crop_width, height))


def save_webp_avatar(image_bytes: bytes, output_path: Path) -> None:
    image = Image.open(BytesIO(image_bytes))
    square = crop_portrait_square(image)
    square.thumbnail((SIZE, SIZE), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (SIZE, SIZE), (248, 250, 252, 0))
    left = (SIZE - square.width) // 2
    top = (SIZE - square.height) // 2
    canvas.alpha_composite(square, (left, top))
    canvas.save(output_path, "WEBP", quality=88, method=6)


def merge_failures(existing: list[dict[str, Any]], failures: list[dict[str, Any]], attempted_ids: list[str]) -> list[dict[str, Any]]:
    attempted = set(attempted_ids)
    preserved = [
        record
        for record in existing
        if not (record.get("stage") == "avatar" and record.get("id") in attempted)
    ]
    return preserved + failures


def selected_ids_from_args() -> set[str] | None:
    for arg in sys.argv[1:]:
        if arg.startswith("--ids="):
            return {item.strip() for item in arg.split("=", 1)[1].split(",") if item.strip()}
    return None


def main() -> None:
    AVATARS_DIR.mkdir(parents=True, exist_ok=True)
    selected_ids = selected_ids_from_args()
    characters = [
        character
        for character in [load_json(path) for path in sorted(CHARACTERS_DIR.glob("*.json"))]
        if selected_ids is None or character["id"] in selected_ids
    ]
    existing_sources = load_json(SOURCES_PATH, {})
    failures: list[dict[str, Any]] = []
    downloaded: list[str] = []
    attempted: list[str] = []
    now = datetime.now(timezone.utc).isoformat()

    for character in characters:
        attempted.append(character["id"])
        try:
            source = resolve_avatar_source(character)
            image_bytes = fetch_bytes(source.source_url)
            save_webp_avatar(image_bytes, AVATARS_DIR / f"{character['id']}.webp")
            existing_sources[character["id"]] = {
                "kind": "fandom-pageimage",
                "title": source.title,
                "sourceUrl": source.source_url,
                "sourceWidth": source.width,
                "sourceHeight": source.height,
                "downloadedAt": now,
            }
            write_json(SOURCES_PATH, existing_sources)
            downloaded.append(character["id"])
            print(f"Downloaded {character['id']} from {source.title}")
        except Exception as error:  # noqa: BLE001 - collect per-character failures
            failures.append({
                "id": character["id"],
                "stage": "avatar",
                "message": str(error),
                "at": now,
            })
            write_json(FAILED_PATH, merge_failures(load_json(FAILED_PATH, []), failures, attempted))
            print(f"Failed {character['id']}: {error}")

    write_json(SOURCES_PATH, existing_sources)
    write_json(FAILED_PATH, merge_failures(load_json(FAILED_PATH, []), failures, attempted))
    print(json.dumps({
        "downloaded": len(downloaded),
        "failed": len(failures),
        "downloadedIds": downloaded,
        "failedIds": [failure["id"] for failure in failures],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
