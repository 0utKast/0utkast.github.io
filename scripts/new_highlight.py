# -*- coding: utf-8 -*-
"""
new_highlight.py — Crea una noticia destacada bilingüe (ES/EN) en content/highlights/ y reconstruye la web.
Uso:
  python scripts/new_highlight.py --slug qwen-4-hugging-face --source "Hugging Face" --source-url "https://huggingface.co/blog/qwen4" --topic ia --title-es "..." --title-en "..."
"""

from __future__ import annotations

import argparse
import datetime
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
HIGHLIGHTS_DIR = ROOT / "content" / "highlights"
VALID_TOPICS = ["ia", "oreilly", "dev", "open-source", "otros"]


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a new curated highlight dispatch and rebuild the site.")
    parser.add_argument("--slug", required=True, help="URL slug (e.g. qwen-4-hugging-face)")
    parser.add_argument("--source", required=True, help="Source name (e.g. Hugging Face, O'Reilly)")
    parser.add_argument("--source-url", required=True, help="Original source URL")
    parser.add_argument("--topic", choices=VALID_TOPICS, default="ia")
    parser.add_argument("--title-es", required=True, help="Spanish title")
    parser.add_argument("--title-en", required=True, help="English title")
    parser.add_argument("--summary-es", default="Resumen breve en español.")
    parser.add_argument("--summary-en", default="Brief English summary.")
    parser.add_argument("--note-es", default="", help="Optional personal note from 0utKast (ES)")
    parser.add_argument("--note-en", default="", help="Optional personal note from 0utKast (EN)")
    parser.add_argument("--image", default=None, help="Optional relative WebP path (e.g. assets/img/highlights/x.webp)")
    parser.add_argument("--date", default=datetime.date.today().isoformat(), help="ISO date YYYY-MM-DD")
    parser.add_argument("--no-build", action="store_true")
    args = parser.parse_args()

    HIGHLIGHTS_DIR.mkdir(parents=True, exist_ok=True)
    out_file = HIGHLIGHTS_DIR / f"{args.date}-{args.slug}.md"
    if out_file.exists():
        raise FileExistsError(f"Highlight already exists: {out_file}")

    published_at = f"{args.date}T{datetime.datetime.now(datetime.timezone.utc).strftime('%H:%M:%SZ')}"
    front = {
        "slug": args.slug,
        "date": args.date,
        "published_at": published_at,
        "source": args.source,
        "source_url": args.source_url,
        "topic": args.topic,
        "image": args.image,
        "es": {
            "title": args.title_es,
            "summary": args.summary_es,
            "note": args.note_es,
            "tags": [args.source],
        },
        "en": {
            "title": args.title_en,
            "summary": args.summary_en,
            "note": args.note_en,
            "tags": [args.source],
        },
        "links": [],
    }
    tpl = f"""---
{json.dumps(front, indent=2, ensure_ascii=False)}
---
<!-- ES -->
Escribe aquí el resumen estructurado en español...

### Puntos clave
- **Punto 1:** ...

### Por qué lo destacamos
...

<!-- EN -->
Write the structured English summary here...

### Key Takeaways
- **Point 1:** ...

### Why It Matters
...
"""
    out_file.write_text(tpl, encoding="utf-8")
    print(f"[NEW HIGHLIGHT OK] {out_file}")

    if not args.no_build:
        subprocess.run([sys.executable, str(ROOT / "scripts" / "build_site.py")], check=True)


if __name__ == "__main__":
    main()
