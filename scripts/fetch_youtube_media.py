# -*- coding: utf-8 -*-
"""
fetch_youtube_media.py — Obtiene metadatos oEmbed y miniatura WebP optimizada de un vídeo de YouTube.
Uso:
  python scripts/fetch_youtube_media.py --url "https://youtu.be/VIDEO_ID" --slug mi-nuevo-video
  python scripts/fetch_youtube_media.py --url "https://youtu.be/VIDEO_ID" --slug mi-nuevo-video --dry-run
"""

from __future__ import annotations

import argparse
import io
import json
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

from PIL import Image

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = pathlib.Path(__file__).resolve().parent.parent
VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")
USER_AGENT = "Mozilla/5.0 (compatible; OutkastDispatchBot/1.0; +https://videotutoriales.com/)"
THUMB_VARIANTS = ("maxresdefault.jpg", "sddefault.jpg", "hqdefault.jpg")
WEBP_QUALITIES = (86, 80, 74, 68, 60, 52)


def extract_video_id(raw: str) -> str:
    """Extrae y valida el ID de 11 caracteres de una URL de YouTube o ID directo."""
    text = (raw or "").strip()
    if VIDEO_ID_RE.match(text):
        return text

    parsed = urllib.parse.urlparse(text)
    host = (parsed.hostname or "").lower()
    if host.startswith("www."):
        host = host[4:]
    if host.startswith("m."):
        host = host[2:]

    candidate = ""
    if host == "youtu.be":
        parts = [p for p in parsed.path.split("/") if p]
        if parts:
            candidate = parts[0]
    elif host in ("youtube.com", "youtube-nocookie.com"):
        qs = urllib.parse.parse_qs(parsed.query)
        if qs.get("v"):
            candidate = qs["v"][0]
        else:
            parts = [p for p in parsed.path.split("/") if p]
            if len(parts) >= 2 and parts[0] in ("shorts", "embed", "live", "v"):
                candidate = parts[1]

    if VIDEO_ID_RE.match(candidate):
        return candidate
    raise ValueError(f"No se pudo extraer un ID válido de YouTube (11 caracteres) de: {raw!r}")


def fetch_oembed(video_id: str, timeout: int = 15) -> tuple[dict[str, str], str | None]:
    """Consulta el endpoint público oEmbed de YouTube para obtener título y autor."""
    watch_url = f"https://www.youtube.com/watch?v={video_id}"
    api_url = (
        "https://www.youtube.com/oembed?url="
        + urllib.parse.quote(watch_url, safe="")
        + "&format=json"
    )
    req = urllib.request.Request(api_url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return (
            {
                "title": str(data.get("title") or "").strip(),
                "author": str(data.get("author_name") or "").strip(),
            },
            None,
        )
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as exc:
        return ({"title": "", "author": ""}, f"{type(exc).__name__}: {exc}")


def download_best_thumbnail(video_id: str, timeout: int = 15) -> tuple[Image.Image, str]:
    """Descarga la mejor miniatura disponible ignorando el placeholder gris 120x90."""
    last_error = "ninguna variante respondió"
    for variant in THUMB_VARIANTS:
        thumb_url = f"https://i.ytimg.com/vi/{video_id}/{variant}"
        req = urllib.request.Request(thumb_url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw_bytes = resp.read()
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = f"{variant}: {type(exc).__name__}: {exc}"
            continue

        try:
            img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
        except Exception as exc:
            last_error = f"{variant}: imagen inválida ({exc})"
            continue

        w, h = img.size
        if w <= 120 and h <= 90:
            last_error = f"{variant}: placeholder {w}x{h}"
            continue
        return img, variant

    raise RuntimeError(f"No se pudo descargar ninguna miniatura válida para {video_id} ({last_error}).")


def optimize_to_webp(
    img: Image.Image,
    out_path: pathlib.Path,
    *,
    max_width: int,
    max_kb: int,
) -> tuple[int, int, float, int]:
    """Recorta franjas 4:3 si procede, redimensiona y guarda en WebP respetando max_kb."""
    w, h = img.size
    if h > 0 and abs((w / h) - (4 / 3)) < 0.05:
        crop_y = int(round(h * 0.125))
        if h - 2 * crop_y > 0:
            img = img.crop((0, crop_y, w, h - crop_y))
            w, h = img.size

    if max_width > 0 and w > max_width:
        new_h = max(1, int(round(h * (max_width / w))))
        img = img.resize((max_width, new_h), Image.Resampling.LANCZOS)
        w, h = img.size

    max_bytes = max_kb * 1024
    best_bytes = b""
    used_quality = WEBP_QUALITIES[-1]
    for q in WEBP_QUALITIES:
        buf = io.BytesIO()
        img.save(buf, format="WEBP", quality=q, method=6)
        data = buf.getvalue()
        best_bytes = data
        used_quality = q
        if len(data) <= max_bytes:
            break

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(best_bytes)
    size_kb = round(len(best_bytes) / 1024, 1)
    return w, h, size_kb, used_quality


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Fetch YouTube oEmbed metadata and save an optimized WebP thumbnail."
    )
    parser.add_argument("--url", required=True, help="YouTube URL or 11-character video ID.")
    parser.add_argument("--slug", required=True, help="Clean URL slug (lowercase letters, digits, hyphens).")
    parser.add_argument("--out-dir", default="assets/img", help="Relative output directory (default: assets/img).")
    parser.add_argument("--max-width", type=int, default=1280, help="Maximum WebP width in pixels (default: 1280).")
    parser.add_argument("--max-kb", type=int, default=200, help="Target max file size in KB (default: 200).")
    parser.add_argument("--dry-run", action="store_true", help="Only fetch oEmbed metadata without writing files.")
    args = parser.parse_args()

    slug = args.slug.strip().lower()
    if not SLUG_RE.match(slug):
        print(json.dumps({"ok": False, "error": f"Slug inválido: {args.slug!r}. Usa [a-z0-9-]."}, ensure_ascii=False))
        sys.exit(2)

    try:
        video_id = extract_video_id(args.url)
    except ValueError as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False))
        sys.exit(2)

    out_dir_rel = pathlib.PurePosixPath(args.out_dir.replace("\\", "/").strip("/"))
    if out_dir_rel.is_absolute() or ".." in out_dir_rel.parts:
        print(json.dumps({"ok": False, "error": f"Directorio de salida no permitido: {args.out_dir!r}"}, ensure_ascii=False))
        sys.exit(2)

    rel_image = (out_dir_rel / f"{slug}.webp").as_posix()
    meta, oembed_warning = fetch_oembed(video_id)

    payload: dict[str, object] = {
        "video_id": video_id,
        "canonical_url": f"https://youtu.be/{video_id}",
        "title": meta["title"],
        "author": meta["author"],
        "image": rel_image,
        "image_kb": None,
        "width": None,
        "height": None,
        "dry_run": bool(args.dry_run),
    }
    if oembed_warning:
        payload["oembed_warning"] = oembed_warning

    if not args.dry_run:
        out_path = (ROOT / pathlib.Path(*out_dir_rel.parts) / f"{slug}.webp").resolve()
        if not out_path.is_relative_to(ROOT.resolve()):
            print(json.dumps({"ok": False, "error": "Ruta de salida fuera del repositorio."}, ensure_ascii=False))
            sys.exit(2)
        try:
            img, variant = download_best_thumbnail(video_id)
            width, height, size_kb, quality = optimize_to_webp(
                img, out_path, max_width=args.max_width, max_kb=args.max_kb
            )
        except Exception as exc:
            payload["ok"] = False
            payload["error"] = f"{type(exc).__name__}: {exc}"
            print(json.dumps(payload, ensure_ascii=False, indent=2))
            sys.exit(1)

        payload["width"] = width
        payload["height"] = height
        payload["image_kb"] = size_kb
        payload["webp_quality"] = quality
        payload["source_thumbnail"] = variant

    print(json.dumps(payload, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
