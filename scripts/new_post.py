# -*- coding: utf-8 -*-
"""
new_post.py — Crea una nueva noticia bilingüe (ES/EN) en content/posts/ y reconstruye la web.
Uso:
  python scripts/new_post.py --slug nuevo-lanzamiento --category mods --title-es "..." --title-en "..."
"""

from __future__ import annotations

import argparse
import datetime
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
POSTS_DIR = ROOT / "content" / "posts"


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a new bilingual news post and rebuild the site.")
    parser.add_argument("--slug", required=True, help="URL slug (e.g. nuevo-comic-sci-fi)")
    parser.add_argument(
        "--category",
        choices=["mods", "comics", "cortos", "juegos", "libros", "ia-cursos", "herramientas"],
        default="mods",
    )
    parser.add_argument("--title-es", required=True, help="Spanish title")
    parser.add_argument("--title-en", required=True, help="English title")
    parser.add_argument("--summary-es", default="Resumen breve en español.")
    parser.add_argument("--summary-en", default="Brief English summary.")
    parser.add_argument("--image", default="assets/img/netrunners-creed.webp")
    parser.add_argument("--youtube-es", default=None, help="11-char YouTube ID for Spanish video")
    parser.add_argument("--youtube-en", default=None, help="11-char YouTube ID for English video")
    parser.add_argument("--youtube-trailer", default=None, help="11-char YouTube ID for trailer video")
    parser.add_argument("--date", default=datetime.date.today().isoformat(), help="ISO date YYYY-MM-DD")
    parser.add_argument("--featured", action="store_true")
    parser.add_argument("--no-build", action="store_true")
    args = parser.parse_args()

    today = args.date
    published_at = f"{args.date}T{datetime.datetime.now(datetime.timezone.utc).strftime('%H:%M:%SZ')}"
    out_file = POSTS_DIR / f"{today}-{args.slug}.md"
    if out_file.exists():
        raise FileExistsError(f"Post already exists: {out_file}")

    front = {
        "slug": args.slug,
        "date": today,
        "published_at": published_at,
        "category": args.category,
        "featured": bool(args.featured),
        "image": args.image,
        "youtube_es": args.youtube_es,
        "youtube_en": args.youtube_en,
        "youtube_trailer": args.youtube_trailer,
        "es": {"title": args.title_es, "summary": args.summary_es, "tags": [args.category]},
        "en": {"title": args.title_en, "summary": args.summary_en, "tags": [args.category]},
        "links": [],
    }
    tpl = f"""---
{json.dumps(front, indent=2, ensure_ascii=False)}
---
<!-- ES -->
Escribe aquí el artículo completo en español...

<!-- EN -->
Write the full English dispatch here...
"""
    out_file.write_text(tpl, encoding="utf-8")
    print(f"[NEW POST OK] {out_file}")

    if not args.no_build:
        subprocess.run([sys.executable, str(ROOT / "scripts" / "build_site.py")], check=True)


if __name__ == "__main__":
    main()
