# -*- coding: utf-8 -*-
"""
sync_paris_books.py — Incremental R2 Uploader for Paris Guides Web Reader
==========================================================================
Reads the 8 local `lector_web/` bundles + covers, builds `catalog.json`,
converts JPG covers for Vols. 7–8 to WebP (600x849, q=82), and uploads all
objects to the private Cloudflare R2 bucket `videotutoriales-books` with
`--remote`, SHA-256 incremental caching, retries, and parallel workers.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
import mimetypes
import pathlib
import subprocess
import sys
import time
from datetime import datetime, timezone

try:
    from PIL import Image, ImageOps
except ImportError:
    Image = None
    ImageOps = None

WORKER_DIR = pathlib.Path(__file__).resolve().parent.parent
SITE_ROOT = WORKER_DIR.parent
BOOKS_JSON_PATH = SITE_ROOT / "content" / "books.json"
WRANGLER_CMD = SITE_ROOT / "cloudflare-backend" / "node_modules" / ".bin" / "wrangler.cmd"
BUCKET_NAME = "videotutoriales-books"
STAGING_DIR = WORKER_DIR / "staging_covers"
CACHE_PATH = WORKER_DIR / ".r2_upload_cache.json"

BOOKS_SPEC = [
    {
        "slug": "barrio-1",
        "volumeNumber": "01",
        "catalogSlug": "vol1-saint-germain",
        "arrondissement": "1er Arrondissement",
        "arrKey": "1er",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris\lector_web"),
        "manifestFile": "audio/barrio1_manifest.json",
        "coverSource": SITE_ROOT / "assets" / "img" / "books" / "barrio1_es.webp",
        "shortTitle": "Saint-Germain-l'Auxerrois",
    },
    {
        "slug": "barrio-2",
        "volumeNumber": "02",
        "catalogSlug": "vol2-les-halles",
        "arrondissement": "1er Arrondissement",
        "arrKey": "1er",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio2\lector_web"),
        "manifestFile": "audio/barrio2_manifest.json",
        "coverSource": SITE_ROOT / "assets" / "img" / "books" / "barrio2_es.webp",
        "shortTitle": "Les Halles",
    },
    {
        "slug": "barrio-3",
        "volumeNumber": "03",
        "catalogSlug": "vol3-palais-royal",
        "arrondissement": "1er Arrondissement",
        "arrKey": "1er",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_3\lector_web"),
        "manifestFile": "audio/barrio3_manifest.json",
        "coverSource": SITE_ROOT / "assets" / "img" / "books" / "barrio3_es.webp",
        "shortTitle": "Palais-Royal",
    },
    {
        "slug": "barrio-4",
        "volumeNumber": "04",
        "catalogSlug": "vol4-place-vendome",
        "arrondissement": "1er Arrondissement",
        "arrKey": "1er",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_4\lector_web"),
        "manifestFile": "audio/barrio4_manifest.json",
        "coverSource": SITE_ROOT / "assets" / "img" / "books" / "barrio4_es.webp",
        "shortTitle": "Place Vendôme",
    },
    {
        "slug": "barrio-5",
        "volumeNumber": "05",
        "catalogSlug": "vol5-gaillon",
        "arrondissement": "2e Arrondissement",
        "arrKey": "2e",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_5\lector_web"),
        "manifestFile": "audio/barrio5_manifest.json",
        "coverSource": SITE_ROOT / "assets" / "img" / "books" / "barrio5_es.webp",
        "shortTitle": "Gaillon",
    },
    {
        "slug": "barrio-6",
        "volumeNumber": "06",
        "catalogSlug": "vol6-vivienne",
        "arrondissement": "2e Arrondissement",
        "arrKey": "2e",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_6\lector_web"),
        "manifestFile": "audio/barrio6_manifest.json",
        "coverSource": SITE_ROOT / "assets" / "img" / "books" / "barrio6_es.webp",
        "shortTitle": "Vivienne",
    },
    {
        "slug": "barrio-7",
        "volumeNumber": "07",
        "catalogSlug": None,
        "arrondissement": "2e Arrondissement",
        "arrKey": "2e",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_7\lector_web"),
        "manifestFile": "audio/barrio7_manifest.json",
        "coverSource": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_7\portada_es.jpg"),
        "shortTitle": "Quartier du Mail",
        "es": {
            "title": "Barrio Nº 7: Mail",
            "shortTitle": "Quartier du Mail",
            "subtitle": "Guía de París escrita por alguien que nunca ha estado en París",
            "synopsis": "Del antiguo Jeu de Mail y la Rue de la Banque a la Place des Victoires, el Hôtel de Massiac, la Basílica de Notre-Dame-des-Victoires, la République du Croissant, La Poste du Louvre, la revolución de la Rue Réaumur y la frontera viva del Sentier.",
            "amazonUrl": None,
        },
        "en": {
            "title": "Neighborhood No. 7: Mail",
            "shortTitle": "Quartier du Mail",
            "subtitle": "A Guide to Paris Written by Someone Who Has Never Been to Paris",
            "synopsis": "From the historic Jeu de Mail and Rue de la Banque to Place des Victoires, Hôtel de Massiac, Notre-Dame-des-Victoires, the République du Croissant press district, La Poste du Louvre, Rue Réaumur, and the Sentier.",
            "amazonUrl": None,
        },
        "date": "2026-11-28",
    },
    {
        "slug": "barrio-8",
        "volumeNumber": "08",
        "catalogSlug": None,
        "arrondissement": "2e Arrondissement",
        "arrKey": "2e",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_7\barrio_8_bonne_nouvelle\lector_web"),
        "manifestFile": "audio/barrio8_manifest.json",
        "coverSource": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_7\barrio_8_bonne_nouvelle\portada_es.jpg"),
        "shortTitle": "Bonne-Nouvelle",
        "es": {
            "title": "Barrio Nº 8: Bonne-Nouvelle",
            "shortTitle": "Bonne-Nouvelle",
            "subtitle": "Guía de París escrita por alguien que nunca ha estado en París",
            "synopsis": "Cierre del 2e arrondissement: la Voie Royale y el teatro nacido de un hospital, la Tour Jean-sans-Peur y el Hôtel de Bourgogne, la Butte-aux-Gravois y la Cour des Miracles, la Porte Saint-Denis, los pasajes de luz y el Boulevard de Sébastopol, la barricada de Denis Dussoubs, la Rue Réaumur oriental y la Rue du Nil.",
            "amazonUrl": None,
        },
        "en": {
            "title": "Neighborhood No. 8: Bonne-Nouvelle",
            "shortTitle": "Bonne-Nouvelle",
            "subtitle": "A Guide to Paris Written by Someone Who Has Never Been to Paris",
            "synopsis": "Closing volume of the 2nd arrondissement: the Voie Royale, Tour Jean-sans-Peur and Hôtel de Bourgogne, Butte-aux-Gravois and Cour des Miracles, Porte Saint-Denis, covered passages and Sébastopol, Denis Dussoubs's barricade, eastern Rue Réaumur, and Rue du Nil.",
            "amazonUrl": None,
        },
        "date": "2026-12-22",
    },
    {
        "slug": "barrio-9",
        "volumeNumber": "09",
        "catalogSlug": None,
        "arrondissement": "3e Arrondissement",
        "arrKey": "3e",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_7\barrio_9_arts_et_metiers\lector_web"),
        "manifestFile": "audio/barrio9_manifest.json",
        "coverSource": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_7\barrio_9_arts_et_metiers\imagenes\portada_es.jpg"),
        "shortTitle": "Arts-et-Métiers",
        "es": {
            "title": "Barrio Nº 9: Arts-et-Métiers",
            "shortTitle": "Arts-et-Métiers",
            "subtitle": "Guía de París escrita por alguien que nunca ha estado en París",
            "synopsis": "Estreno del tercer distrito (Temple) en catorce relatos humanos: el decreto Malraux contra la piqueta, la abadía de Saint-Martin-des-Champs convertida en CNAM, el péndulo de Foucault, el Cura Rojo Jacques Roux, la cárcel de las Madelonnettes, la conjura obrera de 1851, el atentado de 1941 contra la Sinagoga de Nazareth, el falso medievo del 3 rue Volta, la ópera en setenta y cinco noches, Georges Méliès y las siete vidas de La Gaîté Lyrique.",
            "amazonUrl": None,
        },
        "en": {
            "title": "Neighborhood No. 9: Arts-et-Métiers",
            "shortTitle": "Arts-et-Métiers",
            "subtitle": "A Guide to Paris Written by Someone Who Has Never Been to Paris",
            "synopsis": "Opening volume of the 3rd arrondissement told through fourteen dramatic human stories: the Malraux rescue decree, Saint-Martin-des-Champs turned into the CNAM, Foucault's pendulum, the Red Priest Jacques Roux, the Madelonnettes prison, the 1841–1941 Nazareth Synagogue bombing, the myth of 3 rue Volta, the 75-night opera house, Georges Méliès, and La Gaîté Lyrique.",
            "amazonUrl": None,
        },
        "date": "2026-12-23",
    },
    {
        "slug": "barrio-10",
        "volumeNumber": "10",
        "catalogSlug": None,
        "arrondissement": "3e Arrondissement",
        "arrKey": "3e",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_7\barrio_10_enfants_rouges\lector_web"),
        "manifestFile": "audio/barrio10_manifest.json",
        "coverSource": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_7\barrio_10_enfants_rouges\imagenes\portada_es.jpg"),
        "shortTitle": "Enfants-Rouges",
        "es": {
            "title": "Barrio Nº 10: Enfants-Rouges",
            "shortTitle": "Enfants-Rouges",
            "subtitle": "Guía de París escrita por alguien que nunca ha estado en París",
            "synopsis": "Catorce relatos humanos en las 27,18 hectáreas del barrio del Temple y el mercado más antiguo de París: el hospicio escarlata de Margarita de Navarra, la ciudad templaria sin rey, la Place de France truncada por Ravaillac, la Eminencia Gris, Mozart y Rousseau en el Temple, el joven Robespierre, el corazón robado de Luis XVII, el arresto de Toussaint Louverture, el Carreau du Temple y la vaquería que sobrevivió al asfalto.",
            "amazonUrl": None,
        },
        "en": {
            "title": "Neighborhood No. 10: Enfants-Rouges",
            "shortTitle": "Enfants-Rouges",
            "subtitle": "A Guide to Paris Written by Someone Who Has Never Been to Paris",
            "synopsis": "Fourteen human dramas across the 27.18 hectares of the Temple and Paris's oldest covered market: Marguerite de Navarre's scarlet orphanage, the autonomous Templar city, Henry IV's unfinished Place de France, the Gray Eminence, Mozart and Rousseau at the Temple, Robespierre's third-floor room, Louis XVII's stolen heart, the Carreau du Temple, and the last surviving dairy.",
            "amazonUrl": None,
        },
        "date": "2026-12-23",
    },
    {
        "slug": "barrio-11",
        "volumeNumber": "11",
        "catalogSlug": None,
        "arrondissement": "3e Arrondissement",
        "arrKey": "3e",
        "lectorDir": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_7\barrio_11_archives\lector_web"),
        "manifestFile": "audio/barrio11_manifest.json",
        "coverSource": pathlib.Path(r"C:\Libros_Historia_Paris\proyecto_libro_paris_barrio_7\barrio_11_archives\imagenes\portada_es.jpg"),
        "shortTitle": "Archives",
        "es": {
            "title": "Barrio Nº 11: Archives",
            "shortTitle": "Archives",
            "subtitle": "Guía de París escrita por alguien que nunca ha estado en París",
            "synopsis": "Catorce dramas en el corazón documental del Marais: la emboscada contra Luis de Orleans en la rue Vieille-du-Temple, la orquesta secreta de los Guisa, Paul Scarron y Madame de Maintenon, el Hôtel Salé de Eiffel y Picasso, Madame de Sévigné y Ninon de Lenclos, François Mansart, el escándalo del collar de diamantes, Jules Michelet en los Archivos Nacionales, la Pietà de Delacroix, la Capilla de la Humanidad y el Hôtel de Marle.",
            "amazonUrl": None,
        },
        "en": {
            "title": "Neighborhood No. 11: Archives",
            "shortTitle": "Archives",
            "subtitle": "A Guide to Paris Written by Someone Who Has Never Been to Paris",
            "synopsis": "Fourteen gripping stories in the archival heart of the Marais: the 1407 ambush of Louis d'Orléans, the Guise secret orchestra, Scarron and Madame de Maintenon, the Hôtel Salé from salt tax to Eiffel and Picasso, Madame de Sévigné, François Mansart, the Diamond Necklace Affair, Jules Michelet at the National Archives, Delacroix's Pietà, the Chapel of Humanity, and the Hôtel de Marle.",
            "amazonUrl": None,
        },
        "date": "2026-12-23",
    },
]

CONTENT_TYPES = {
    ".pdf": "application/pdf",
    ".mp3": "audio/mpeg",
    ".json": "application/json; charset=utf-8",
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".png": "image/png",
}


def sha256_file(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def fmt_duration(sec: float) -> str:
    s = int(round(sec))
    h = s // 3600
    m = (s % 3600) // 60
    r = s % 60
    if h > 0:
        return f"{h}h {m:02d}m"
    return f"{m}m {r:02d}s"


def prepare_cover(slug: str, src: pathlib.Path) -> pathlib.Path:
    if not src.is_file():
        raise FileNotFoundError(f"Cover not found for {slug}: {src}")
    if src.suffix.lower() == ".webp":
        return src
    if Image is None or ImageOps is None:
        raise RuntimeError("Pillow is required to convert JPG covers to WebP.")
    STAGING_DIR.mkdir(parents=True, exist_ok=True)
    out = STAGING_DIR / f"{slug}_cover.webp"
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im = ImageOps.fit(im, (600, 849), method=Image.Resampling.LANCZOS)
        quality = 82
        while quality >= 50:
            im.save(out, format="WEBP", quality=quality, method=6)
            if out.stat().st_size <= 150 * 1024:
                break
            quality -= 6
    return out


def load_cache() -> dict[str, str]:
    if CACHE_PATH.is_file():
        try:
            return json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def save_cache(cache: dict[str, str]) -> None:
    CACHE_PATH.write_text(json.dumps(cache, indent=2, sort_keys=True), encoding="utf-8")


def upload_one(r2_key: str, local_path: pathlib.Path, content_type: str, digest: str, dry_run: bool) -> tuple[str, str, int]:
    size = local_path.stat().st_size
    if dry_run:
        return (r2_key, digest, size)
    cmd = [
        str(WRANGLER_CMD),
        "r2",
        "object",
        "put",
        f"{BUCKET_NAME}/{r2_key}",
        "--file",
        str(local_path),
        "--content-type",
        content_type,
        "--remote",
    ]
    last_err = ""
    for attempt in range(1, 4):
        proc = subprocess.run(
            cmd,
            cwd=str(WORKER_DIR),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        if proc.returncode == 0:
            return (r2_key, digest, size)
        last_err = (proc.stderr or proc.stdout or "").strip()
        if attempt < 3:
            time.sleep(2 * attempt)
    raise RuntimeError(f"Failed uploading {r2_key} after 3 attempts: {last_err}")


def build_plan(only_slug: str | None = None):
    books_json = json.loads(BOOKS_JSON_PATH.read_text(encoding="utf-8"))
    by_slug = {b["slug"]: b for b in books_json.get("books", [])}

    catalog_books: list[dict] = []
    uploads: list[tuple[str, pathlib.Path, str]] = []

    for spec in BOOKS_SPEC:
        slug = spec["slug"]
        lector_dir = spec["lectorDir"]
        manifest_path = lector_dir / spec["manifestFile"]
        if not manifest_path.is_file():
            raise FileNotFoundError(f"Manifest missing for {slug}: {manifest_path}")

        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        pdf_rel = manifest.get("pdf_url") or "libro_web.pdf"
        pdf_path = lector_dir / pdf_rel
        if not pdf_path.is_file():
            raise FileNotFoundError(f"PDF missing for {slug}: {pdf_path}")

        cover_path = prepare_cover(slug, spec["coverSource"])
        chapters = manifest.get("chapters") or []
        total_dur = 0.0
        audio_bytes = 0
        chapters_summary = []

        book_mp3_uploads = []
        for ch in chapters:
            src_rel = str(ch.get("src") or "").replace("\\", "/")
            mp3_path = lector_dir / src_rel
            if not mp3_path.is_file():
                raise FileNotFoundError(f"MP3 missing for {slug}: {mp3_path}")
            dur = float(ch.get("duration_s") or 0.0)
            total_dur += dur
            audio_bytes += mp3_path.stat().st_size
            book_mp3_uploads.append((f"{slug}/{src_rel}", mp3_path, "audio/mpeg"))
            chapters_summary.append({
                "id": ch.get("id", ""),
                "title": ch.get("title", ""),
                "start_page": int(ch.get("start_page") or 1),
                "end_page": int(ch.get("end_page") or 1),
                "duration_s": round(dur, 1),
            })

        pages_count = max((c["end_page"] for c in chapters_summary), default=1)
        pdf_bytes = pdf_path.stat().st_size

        full_mp3_rel = f"audio/barrio{int(spec['volumeNumber'])}_completo.mp3"
        full_mp3_path = lector_dir / full_mp3_rel
        if not full_mp3_path.is_file():
            raise FileNotFoundError(f"Full uncut MP3 missing for {slug}: {full_mp3_path}")
        full_audio_bytes = full_mp3_path.stat().st_size

        base = by_slug.get(spec["catalogSlug"]) if spec["catalogSlug"] else None
        if base:
            es_meta = {
                "title": base["es"]["title"],
                "shortTitle": spec["shortTitle"],
                "subtitle": base["es"]["subtitle"],
                "synopsis": base["es"]["synopsis"],
                "amazonUrl": base["es"].get("amazonUrl"),
            }
            en_meta = {
                "title": base["en"]["title"],
                "shortTitle": spec["shortTitle"],
                "subtitle": base["en"]["subtitle"],
                "synopsis": base["en"]["synopsis"],
                "amazonUrl": base["en"].get("amazonUrl"),
            }
            date_str = base["date"]
        else:
            es_meta = spec["es"]
            en_meta = spec["en"]
            date_str = spec["date"]

        entry = {
            "slug": slug,
            "volumeNumber": spec["volumeNumber"],
            "date": date_str,
            "arrondissement": spec["arrondissement"],
            "arrKey": spec["arrKey"],
            "audioLang": "ES",
            "pagesCount": pages_count,
            "chaptersCount": len(chapters_summary),
            "totalDurationSec": round(total_dur, 1),
            "totalDurationLabel": fmt_duration(total_dur),
            "pdfSizeMb": round(pdf_bytes / (1024 * 1024), 1),
            "audioSizeMb": round(audio_bytes / (1024 * 1024), 1),
            "fullAudioPath": full_mp3_rel,
            "fullAudioSizeMb": round(full_audio_bytes / (1024 * 1024), 1),
            "manifestPath": spec["manifestFile"].replace("\\", "/"),
            "es": es_meta,
            "en": en_meta,
            "chapters": chapters_summary,
        }
        catalog_books.append(entry)

        if only_slug and slug != only_slug:
            continue

        uploads.append((f"{slug}/cover.webp", cover_path, "image/webp"))
        uploads.append((f"{slug}/{pdf_rel}", pdf_path, "application/pdf"))
        uploads.append((f"{slug}/{spec['manifestFile'].replace(chr(92), '/')}", manifest_path, "application/json; charset=utf-8"))
        uploads.append((f"{slug}/{full_mp3_rel}", full_mp3_path, "audio/mpeg"))
        uploads.extend(book_mp3_uploads)

    STAGING_DIR.mkdir(parents=True, exist_ok=True)
    catalog_out = STAGING_DIR / "catalog.json"
    catalog_payload = {
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "count": len(catalog_books),
        "books": catalog_books,
    }
    catalog_out.write_text(json.dumps(catalog_payload, indent=2, ensure_ascii=False), encoding="utf-8")
    uploads.append(("catalog.json", catalog_out, "application/json; charset=utf-8"))

    return catalog_payload, uploads


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync Paris Guides web reader bundles to Cloudflare R2.")
    parser.add_argument("--dry-run", action="store_true", help="Validate and list uploads without calling wrangler.")
    parser.add_argument("--only", type=str, default=None, help="Upload only one book slug (e.g. barrio-7) plus catalog.json.")
    parser.add_argument("--workers", type=int, default=6, help="Parallel upload workers (default: 6).")
    parser.add_argument("--force", action="store_true", help="Ignore SHA-256 upload cache and re-upload all files.")
    args = parser.parse_args()

    if not args.dry_run and not WRANGLER_CMD.is_file():
        print(f"[ERROR] wrangler.cmd not found at {WRANGLER_CMD}", file=sys.stderr)
        return 1

    catalog_payload, uploads = build_plan(only_slug=args.only)
    total_mb = sum(p.stat().st_size for _, p, _ in uploads) / (1024 * 1024)
    print(f"[PLAN] {catalog_payload['count']} books in catalog.json | {len(uploads)} target objects | {total_mb:.1f} MB total")

    for b in catalog_payload["books"]:
        print(
            f"  - {b['slug']} (Vol. {b['volumeNumber']}): {b['pagesCount']}p, "
            f"{b['chaptersCount']} ch, {b['totalDurationLabel']}, "
            f"PDF {b['pdfSizeMb']} MB, MP3 {b['audioSizeMb']} MB"
        )

    cache = {} if args.force else load_cache()
    pending = []
    skipped = 0
    for r2_key, local_path, ctype in uploads:
        digest = sha256_file(local_path)
        if not args.force and r2_key != "catalog.json" and cache.get(r2_key) == digest:
            skipped += 1
            continue
        pending.append((r2_key, local_path, ctype, digest))

    print(f"[SYNC] Pending upload: {len(pending)} objects | Skipped (cached): {skipped}")
    if not pending:
        print("[DONE] Everything is already up to date.")
        return 0

    if args.dry_run:
        for r2_key, local_path, ctype, _ in pending[:12]:
            print(f"  [DRY-RUN] {BUCKET_NAME}/{r2_key} ({local_path.stat().st_size / 1024:.0f} KB, {ctype})")
        if len(pending) > 12:
            print(f"  ... and {len(pending) - 12} more objects.")
        return 0

    done = 0
    uploaded_bytes = 0
    start = time.time()
    errors = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futs = {
            pool.submit(upload_one, r2_key, local_path, ctype, digest, False): r2_key
            for r2_key, local_path, ctype, digest in pending
        }
        for fut in concurrent.futures.as_completed(futs):
            key = futs[fut]
            try:
                r2_key, digest, size = fut.result()
                cache[r2_key] = digest
                done += 1
                uploaded_bytes += size
                if done % 10 == 0 or done == len(pending):
                    elapsed = max(0.1, time.time() - start)
                    mb = uploaded_bytes / (1024 * 1024)
                    print(f"[PROGRESS] {done}/{len(pending)} uploaded ({mb:.1f} MB in {elapsed:.1f}s)")
                    save_cache(cache)
            except Exception as exc:
                errors.append((key, str(exc)))
                print(f"[ERROR] {key}: {exc}", file=sys.stderr)

    save_cache(cache)
    if errors:
        print(f"[FAIL] {len(errors)} upload error(s).", file=sys.stderr)
        return 1

    elapsed = max(0.1, time.time() - start)
    print(f"[OK] Uploaded {done} objects ({uploaded_bytes / (1024 * 1024):.1f} MB) in {elapsed:.1f}s to R2 bucket '{BUCKET_NAME}'.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
