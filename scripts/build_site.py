# -*- coding: utf-8 -*-
"""
build_site.py — Static Newsroom Builder for 0utKast Dispatch (videotutoriales.com)
==============================================================================
Reads all Markdown posts in content/posts/*.md and curated external highlights in
content/highlights/*.md, fetches live public GitHub repos for user '0utKast'
(falling back to cached data/repos_live.json offline), and builds:
  - data/news.json
  - data/highlights.json
  - data/repos_live.json
  - posts/<slug>.html (bilingual SEO article pages with embedded YouTube player)
  - highlights/<slug>.html (bilingual curated highlight pages with curator notes)
  - feed.xml (RSS 2.0)
  - sitemap.xml
Uses 100% Python standard library so GitHub Actions needs zero pip installs.
"""

from __future__ import annotations

import email.utils
import hashlib
import html
import json
import os
import pathlib
import re
import urllib.request
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
POSTS_DIR = ROOT / "content" / "posts"
OUT_POSTS_DIR = ROOT / "posts"
HIGHLIGHTS_DIR = ROOT / "content" / "highlights"
OUT_HIGHLIGHTS_DIR = ROOT / "highlights"
OUT_COMMUNITY_DIR = ROOT / "community"
SHORTS_SRC = ROOT / "content" / "shorts.json"
OUT_SHORTS_DIR = ROOT / "shorts"
BOOKS_SRC = ROOT / "content" / "books.json"
OUT_BOOKS_DIR = ROOT / "books"
OUT_PARIS_GUIDES_DIR = OUT_BOOKS_DIR / "guias-paris"
GAMES_SRC = ROOT / "content" / "games.json"
OUT_GAMES_DIR = ROOT / "games"
OUT_DISPATCHES_DIR = ROOT / "dispatches"
DATA_DIR = ROOT / "data"

SITE_URL = "https://videotutoriales.com"
GITHUB_USER = "0utKast"

CATEGORY_LABELS = {
    "mods": {"es": "Mods", "en": "Mods"},
    "comics": {"es": "Cómics", "en": "Comics"},
    "cortos": {"es": "Cortos 4K", "en": "4K Shorts"},
    "juegos": {"es": "Juegos", "en": "Games"},
    "libros": {"es": "Libros", "en": "Books"},
    "ia-cursos": {"es": "IA & Cursos", "en": "AI & Courses"},
    "herramientas": {"es": "Herramientas", "en": "Tools"},
}

TOPIC_LABELS = {
    "ia": {"es": "IA", "en": "AI"},
    "oreilly": {"es": "O'Reilly", "en": "O'Reilly"},
    "dev": {"es": "Desarrollo", "en": "Dev & Tools"},
    "open-source": {"es": "Open Source", "en": "Open Source"},
    "otros": {"es": "Otros", "en": "Other"},
}

EN_MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


def format_date_localized(iso_str: str) -> tuple[str, str]:
    """Return (ES DD/MM/YYYY, EN Mon D, YYYY) from an ISO-8601 date prefix."""
    raw = str(iso_str or "").strip()
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", raw)
    if not m:
        return (raw, raw)
    y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
    if not (1 <= mo <= 12 and 1 <= d <= 31):
        return (raw, raw)
    return (f"{d:02d}/{mo:02d}/{y:04d}", f"{EN_MONTHS[mo - 1]} {d}, {y:04d}")


def md_to_html(md_text: str) -> str:
    """Lightweight Markdown-to-HTML converter supporting headings, lists, links, bold, italic, and code."""
    lines = md_text.strip().splitlines()
    out: list[str] = []
    in_ul = False
    in_ol = False

    def close_lists() -> None:
        nonlocal in_ul, in_ol
        if in_ul:
            out.append("</ul>")
            in_ul = False
        if in_ol:
            out.append("</ol>")
            in_ol = False

    def inline_fmt(s: str) -> str:
        s = html.escape(s)
        # Links [text](url) — keep internal videotutoriales.com / 0utkast.github.io links in same tab
        def _repl_link(m: re.Match[str]) -> str:
            label, href = m.group(1), m.group(2)
            if href.startswith(f"{SITE_URL}/") or href == SITE_URL or href.startswith("https://0utkast.github.io/"):
                return f'<a href="{href}">{label}</a>'
            return f'<a href="{href}" target="_blank" rel="noopener noreferrer">{label}</a>'

        s = re.sub(r"\[([^\]]+)\]\((https?://[^)]+)\)", _repl_link, s)
        # Inline code
        s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
        # Bold & italic
        s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
        s = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", s)
        return s

    for raw in lines:
        line = raw.strip()
        if not line:
            close_lists()
            continue
        if line.startswith("### "):
            close_lists()
            out.append(f"<h3>{inline_fmt(line[4:])}</h3>")
        elif line.startswith("## "):
            close_lists()
            out.append(f"<h2>{inline_fmt(line[3:])}</h2>")
        elif line.startswith("- "):
            if in_ol:
                close_lists()
            if not in_ul:
                out.append("<ul>")
                in_ul = True
            out.append(f"<li>{inline_fmt(line[2:])}</li>")
        elif re.match(r"^\d+\.\s+", line):
            if in_ul:
                close_lists()
            if not in_ol:
                out.append("<ol>")
                in_ol = True
            item = re.sub(r"^\d+\.\s+", "", line)
            out.append(f"<li>{inline_fmt(item)}</li>")
        else:
            close_lists()
            out.append(f"<p>{inline_fmt(line)}</p>")

    close_lists()
    return "\n".join(out)


def _parse_frontmatter_and_body(path: pathlib.Path) -> tuple[dict, str, str]:
    """Parse JSON frontmatter and bilingual ES/EN Markdown bodies from a post file."""
    raw = path.read_text(encoding="utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", raw, re.DOTALL)
    if not m:
        raise ValueError(f"Invalid frontmatter in {path}")
    meta = json.loads(m.group(1))
    body = m.group(2)

    es_match = re.search(r"<!--\s*ES\s*-->(.*?)(?=<!--\s*EN\s*-->|$)", body, re.DOTALL)
    en_match = re.search(r"<!--\s*EN\s*-->(.*?)$", body, re.DOTALL)
    body_es_md = es_match.group(1).strip() if es_match else body.strip()
    body_en_md = en_match.group(1).strip() if en_match else body_es_md
    return meta, md_to_html(body_es_md), md_to_html(body_en_md)


def parse_post(path: pathlib.Path) -> dict:
    meta, body_es_html, body_en_html = _parse_frontmatter_and_body(path)
    slug = meta["slug"]
    meta["published_at"] = (meta.get("published_at") or "").strip() or f"{meta['date']}T00:00:00Z"
    meta["url"] = f"posts/{slug}.html"
    meta["body_es_html"] = body_es_html
    meta["body_en_html"] = body_en_html
    meta["categoryLabel"] = CATEGORY_LABELS.get(meta["category"], {"es": meta["category"], "en": meta["category"]})
    return meta


def parse_highlight(path: pathlib.Path) -> dict:
    """Parse a curated external highlight dispatch from content/highlights/*.md."""
    meta, body_es_html, body_en_html = _parse_frontmatter_and_body(path)
    slug = meta["slug"]
    topic = meta.get("topic") or "otros"
    image = (meta.get("image") or "").strip() or None
    for lang_key in ("es", "en"):
        block = meta.setdefault(lang_key, {})
        block["note"] = (block.get("note") or "").strip()
        block["tags"] = block.get("tags") or []
    meta["published_at"] = (meta.get("published_at") or "").strip() or f"{meta['date']}T00:00:00Z"
    meta["topic"] = topic
    meta["image"] = image
    meta["url"] = f"highlights/{slug}.html"
    meta["body_es_html"] = body_es_html
    meta["body_en_html"] = body_en_html
    meta["topicLabel"] = TOPIC_LABELS.get(topic, {"es": topic, "en": topic})
    return meta


def fetch_github_repos(cache_path: pathlib.Path) -> list[dict]:
    url = f"https://api.github.com/users/{GITHUB_USER}/repos?sort=pushed&per_page=30&type=owner"
    headers = {
        "User-Agent": "0utKast-Dispatch-Builder/1.0",
        "Accept": "application/vnd.github+json",
    }
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"

    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw_list = json.loads(resp.read().decode("utf-8"))
        repos = []
        for r in raw_list:
            if r.get("private") or r.get("fork"):
                continue
            if r.get("name") == "0utkast.github.io":
                continue
            repos.append({
                "name": r["name"],
                "url": r["html_url"],
                "homepage": r.get("homepage") or "",
                "description": (r.get("description") or "").strip(),
                "language": r.get("language") or "Multi",
                "stars": int(r.get("stargazers_count", 0)),
                "pushedAt": (r.get("pushed_at") or "")[:10],
                "topics": r.get("topics") or [],
            })
        repos.sort(key=lambda x: x["pushedAt"], reverse=True)
        return repos
    except Exception as exc:
        print(f"[WARN] Could not fetch live GitHub repos ({exc}); using cached file if present.")
        if cache_path.is_file():
            return json.loads(cache_path.read_text(encoding="utf-8")).get("repos", [])
        return []


def _asset_hash(path: pathlib.Path) -> str:
    """Return short SHA-256 cache-busting token for a static asset."""
    return hashlib.sha256(path.read_bytes()).hexdigest()[:8]


def stamp_index_assets(css_v: str, js_v: str, webmcp_v: str) -> None:
    """Update versioned CSS/JS query parameters in root index.html."""
    idx_path = ROOT / "index.html"
    txt = idx_path.read_text(encoding="utf-8")
    txt = re.sub(r'css/styles\.css(?:\?v=[a-f0-9]+)?', f"css/styles.css?v={css_v}", txt)
    txt = re.sub(r'js/app\.js(?:\?v=[a-f0-9]+)?', f"js/app.js?v={js_v}", txt)
    txt = re.sub(r'js/webmcp\.js(?:\?v=[a-f0-9]+)?', f"js/webmcp.js?v={webmcp_v}", txt)
    idx_path.write_text(txt, encoding="utf-8")


def render_article_page(
    post: dict,
    prev_post: dict | None,
    next_post: dict | None,
    css_v: str,
    cfg_v: str,
    comments_v: str,
    webmcp_v: str,
) -> str:
    slug = post["slug"]
    title_es = html.escape(post["es"]["title"])
    title_en = html.escape(post["en"]["title"])
    sum_es = html.escape(post["es"]["summary"])
    sum_en = html.escape(post["en"]["summary"])
    cat_es = html.escape(post["categoryLabel"]["es"])
    cat_en = html.escape(post["categoryLabel"]["en"])
    date_es, date_en = format_date_localized(post["date"])
    img_rel = f"../{post['image']}"
    og_img = f"{SITE_URL}/{post['image']}"

    links_es_html = []
    links_en_html = []
    for lk in post.get("links", []):
        cls = "btn btn-primary" if lk.get("primary") else "btn btn-secondary"
        raw_es = lk["url"]
        raw_en = lk.get("url_en") or raw_es
        u_es = html.escape(raw_es)
        u_en = html.escape(raw_en)
        l_es = html.escape(lk["label_es"])
        l_en = html.escape(lk["label_en"])
        attr_es = "" if (raw_es.startswith(f"{SITE_URL}/") or raw_es == SITE_URL or raw_es.startswith("https://0utkast.github.io/")) else ' target="_blank" rel="noopener noreferrer"'
        attr_en = "" if (raw_en.startswith(f"{SITE_URL}/") or raw_en == SITE_URL or raw_en.startswith("https://0utkast.github.io/")) else ' target="_blank" rel="noopener noreferrer"'
        links_es_html.append(f'<a class="{cls}" href="{u_es}"{attr_es}>{l_es} ↗</a>')
        links_en_html.append(f'<a class="{cls}" href="{u_en}"{attr_en}>{l_en} ↗</a>')

    yt_es = post.get("youtube_es") or post.get("youtube_trailer") or ""
    yt_en = post.get("youtube_en") or post.get("youtube_trailer") or ""

    yt_block_es = (
        f'<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/{html.escape(yt_es)}" '
        f'title="{title_es}" loading="lazy" allowfullscreen></iframe></div>'
        if yt_es else ""
    )
    yt_block_en = (
        f'<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/{html.escape(yt_en)}" '
        f'title="{title_en}" loading="lazy" allowfullscreen></iframe></div>'
        if yt_en else ""
    )

    nav_prev = (
        f'<a class="post-nav-card" href="{prev_post["slug"]}.html">'
        f'<span class="post-nav-kicker" data-es="← Anterior" data-en="← Previous">← Anterior</span>'
        f'<strong class="lang-es">{html.escape(prev_post["es"]["title"])}</strong>'
        f'<strong class="lang-en" hidden>{html.escape(prev_post["en"]["title"])}</strong></a>'
        if prev_post else "<span></span>"
    )
    nav_next = (
        f'<a class="post-nav-card align-right" href="{next_post["slug"]}.html">'
        f'<span class="post-nav-kicker" data-es="Siguiente →" data-en="Next →">Siguiente →</span>'
        f'<strong class="lang-es">{html.escape(next_post["es"]["title"])}</strong>'
        f'<strong class="lang-en" hidden>{html.escape(next_post["en"]["title"])}</strong></a>'
        if next_post else "<span></span>"
    )

    return f"""<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title_es} — 0utKast Dispatch</title>
  <meta name="description" content="{sum_es}" />
  <meta property="og:title" content="{title_es}" />
  <meta property="og:description" content="{sum_es}" />
  <meta property="og:image" content="{og_img}" />
  <meta property="og:type" content="article" />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
  <link rel="alternate" type="application/rss+xml" title="0utKast Dispatch RSS" href="../feed.xml" />
  <link rel="alternate" type="text/plain" title="LLMs Index (llms.txt)" href="../llms.txt" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700;6..72,800&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../css/styles.css?v={css_v}" />
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="../index.html">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="16" rx="2"></rect>
            <line x1="7" y1="9" x2="17" y2="9"></line>
            <line x1="7" y1="13" x2="13" y2="13"></line>
          </svg>
        </span>
        <span class="brand-text">0UTKAST <span class="brand-accent">DISPATCH</span></span>
      </a>

      <nav class="main-nav" aria-label="Navigation">
        <a href="../index.html" class="nav-link" data-es="Portada" data-en="Front Page">Portada</a>
        <a href="../highlights/index.html" class="nav-link" data-es="Destacadas" data-en="Highlights">Destacadas</a>
        <a href="../community/index.html" class="nav-link" data-es="Comunidad" data-en="Community">Comunidad</a>
        <a href="../shorts/index.html" class="nav-link" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a>
        <a href="../games/index.html" class="nav-link" data-es="Juegos" data-en="Games">Juegos</a>
        <a href="../books/index.html" class="nav-link" data-es="Libros" data-en="Books">Libros</a>
        <a href="https://videotutoriales.com/comics/" class="nav-link" data-es="Cómics" data-en="Comics">Cómics</a>
        <a href="https://github.com/0utKast" target="_blank" rel="noopener noreferrer" class="nav-link">GitHub</a>
      </nav>

      <div class="header-controls">
        <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Toggle theme">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
        </button>
        <div class="lang-switch" role="group" aria-label="Language">
          <button type="button" class="lang-btn" data-lang="es" aria-pressed="true">ES</button>
          <button type="button" class="lang-btn" data-lang="en" aria-pressed="false">EN</button>
        </div>
      </div>
    </div>
  </header>

  <main class="article-shell">
    <a class="back-link" href="../index.html" data-es="← Volver a todas las noticias" data-en="← Back to all dispatches">← Volver a todas las noticias</a>

    <article class="article-card">
      <div class="article-meta">
        <span class="cat-badge cat-{html.escape(post['category'])} lang-es">{cat_es}</span>
        <span class="cat-badge cat-{html.escape(post['category'])} lang-en" hidden>{cat_en}</span>
        <time datetime="{post['date']}" data-es="{date_es}" data-en="{date_en}">{date_es}</time>
      </div>

      <h1 class="article-headline lang-es">{title_es}</h1>
      <h1 class="article-headline lang-en" hidden>{title_en}</h1>

      <p class="article-deck lang-es">{sum_es}</p>
      <p class="article-deck lang-en" hidden>{sum_en}</p>

      <div class="article-cover">
        <img src="{img_rel}" alt="{title_es}" width="1280" height="720" />
      </div>

      <div class="article-cta-row lang-es">{''.join(links_es_html)}</div>
      <div class="article-cta-row lang-en" hidden>{''.join(links_en_html)}</div>

      <div class="article-body lang-es">{post['body_es_html']}{yt_block_es}</div>
      <div class="article-body lang-en" hidden>{post['body_en_html']}{yt_block_en}</div>
    </article>

    <nav class="post-nav" aria-label="Adjacent dispatches">
      {nav_prev}
      {nav_next}
    </nav>

    <section class="comments-shell" id="commentsSection" data-page-id="post:{html.escape(slug)}" aria-label="Comments"></section>
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <p>0utKast Dispatch · <a href="../index.html">videotutoriales.com</a> · <a href="../dispatches/index.html" data-es="Archivo" data-en="Archive">Archivo</a> · <a href="../highlights/index.html" data-es="Destacadas" data-en="Highlights">Destacadas</a> · <a href="../community/index.html" data-es="Comunidad" data-en="Community">Comunidad</a> · <a href="../shorts/index.html" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a> · <a href="../games/index.html" data-es="Juegos" data-en="Games">Juegos</a> · <a href="../feed.xml">RSS</a> · <a href="../books/index.html" data-es="Libros" data-en="Books">Libros</a> · <a href="https://videotutoriales.com/comics/">0utKast Comics</a></p>
    </div>
  </footer>

  <script>
    (() => {{
      const applyTheme = (th) => {{
        document.documentElement.dataset.theme = th;
        localStorage.setItem("outkast_theme", th);
      }};
      const applyLang = (lg) => {{
        document.documentElement.lang = lg;
        localStorage.setItem("outkast_lang", lg);
        document.querySelectorAll(".lang-es").forEach(el => el.hidden = (lg !== "es"));
        document.querySelectorAll(".lang-en").forEach(el => el.hidden = (lg !== "en"));
        document.querySelectorAll("[data-es]").forEach(el => {{ el.textContent = lg === "es" ? el.dataset.es : el.dataset.en; }});
        document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === lg ? "true" : "false"));
      }};
      const savedTheme = localStorage.getItem("outkast_theme") || "dark";
      applyTheme(savedTheme);
      $("themeToggleBtn")?.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
      function $(id) {{ return document.getElementById(id); }}
      const initLang = localStorage.getItem("outkast_lang") || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");
      applyLang(initLang);
      document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
    }})();
  </script>
  <script src="../js/community-config.js?v={cfg_v}"></script>
  <script src="../js/comments.js?v={comments_v}"></script>
  <script src="../js/webmcp.js?v={webmcp_v}" data-base="../" defer></script>
</body>
</html>
"""


def _render_nav_card(item: dict | None, is_next: bool) -> str:
    if not item:
        return "<span></span>"
    align_cls = " align-right" if is_next else ""
    kicker_es = "Siguiente →" if is_next else "← Anterior"
    kicker_en = "Next →" if is_next else "← Previous"
    return (
        f'<a class="post-nav-card{align_cls}" href="{item["slug"]}.html">'
        f'<span class="post-nav-kicker" data-es="{kicker_es}" data-en="{kicker_en}">{kicker_es}</span>'
        f'<strong class="lang-es">{html.escape(item["es"]["title"])}</strong>'
        f'<strong class="lang-en" hidden>{html.escape(item["en"]["title"])}</strong></a>'
    )


def render_highlight_page(
    item: dict,
    prev_item: dict | None,
    next_item: dict | None,
    css_v: str,
    cfg_v: str,
    comments_v: str,
    webmcp_v: str,
) -> str:
    """Render a standalone bilingual curated highlight page under highlights/<slug>.html."""
    title_es = html.escape(item["es"]["title"])
    title_en = html.escape(item["en"]["title"])
    sum_es = html.escape(item["es"]["summary"])
    sum_en = html.escape(item["en"]["summary"])
    note_es = html.escape(item["es"]["note"])
    note_en = html.escape(item["en"]["note"])
    topic_es = html.escape(item["topicLabel"]["es"])
    topic_en = html.escape(item["topicLabel"]["en"])
    source_name = html.escape(item["source"])
    source_url = html.escape(item["source_url"])
    date_es, date_en = format_date_localized(item["date"])

    if item["image"]:
        og_meta = f'<meta property="og:image" content="{SITE_URL}/{html.escape(item["image"])}" />'
        cover_block = (
            f'<div class="article-cover">'
            f'<img src="../{html.escape(item["image"])}" alt="{title_es}" width="1280" height="720" />'
            f'</div>'
        )
    else:
        og_meta = ""
        cover_block = ""

    note_icon = (
        '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" '
        'stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path>'
        '<path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path></svg>'
    )
    note_block_es = (
        f'<aside class="curator-note lang-es">'
        f'<span class="curator-note-label">{note_icon} Nota de 0utKast</span>'
        f'<p>{note_es}</p></aside>'
        if note_es else ""
    )
    note_block_en = (
        f'<aside class="curator-note lang-en" hidden>'
        f'<span class="curator-note-label">{note_icon} 0utKast\'s Note</span>'
        f'<p>{note_en}</p></aside>'
        if note_en else ""
    )

    links_es_html = [
        f'<a class="btn btn-primary" href="{source_url}" target="_blank" rel="noopener noreferrer">Abrir fuente original ({source_name}) ↗</a>'
    ]
    links_en_html = [
        f'<a class="btn btn-primary" href="{source_url}" target="_blank" rel="noopener noreferrer">Open original source ({source_name}) ↗</a>'
    ]
    for lk in item.get("links", []):
        u_es = html.escape(lk["url"])
        u_en = html.escape(lk.get("url_en") or lk["url"])
        l_es = html.escape(lk["label_es"])
        l_en = html.escape(lk["label_en"])
        links_es_html.append(f'<a class="btn btn-secondary" href="{u_es}" target="_blank" rel="noopener noreferrer">{l_es} ↗</a>')
        links_en_html.append(f'<a class="btn btn-secondary" href="{u_en}" target="_blank" rel="noopener noreferrer">{l_en} ↗</a>')

    nav_prev = _render_nav_card(prev_item, is_next=False)
    nav_next = _render_nav_card(next_item, is_next=True)

    return f"""<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title_es} — 0utKast Dispatch</title>
  <meta name="description" content="{sum_es}" />
  <meta property="og:title" content="{title_es}" />
  <meta property="og:description" content="{sum_es}" />
  {og_meta}
  <meta property="og:type" content="article" />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
  <link rel="alternate" type="application/rss+xml" title="0utKast Dispatch RSS" href="../feed.xml" />
  <link rel="alternate" type="text/plain" title="LLMs Index (llms.txt)" href="../llms.txt" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700;6..72,800&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../css/styles.css?v={css_v}" />
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="../index.html">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="16" rx="2"></rect>
            <line x1="7" y1="9" x2="17" y2="9"></line>
            <line x1="7" y1="13" x2="13" y2="13"></line>
          </svg>
        </span>
        <span class="brand-text">0UTKAST <span class="brand-accent">DISPATCH</span></span>
      </a>

      <nav class="main-nav" aria-label="Navigation">
        <a href="../index.html" class="nav-link" data-es="Portada" data-en="Front Page">Portada</a>
        <a href="index.html" class="nav-link is-current" data-es="Destacadas" data-en="Highlights">Destacadas</a>
        <a href="../community/index.html" class="nav-link" data-es="Comunidad" data-en="Community">Comunidad</a>
        <a href="../shorts/index.html" class="nav-link" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a>
        <a href="../games/index.html" class="nav-link" data-es="Juegos" data-en="Games">Juegos</a>
        <a href="../books/index.html" class="nav-link" data-es="Libros" data-en="Books">Libros</a>
        <a href="https://videotutoriales.com/comics/" class="nav-link" data-es="Cómics" data-en="Comics">Cómics</a>
        <a href="https://github.com/0utKast" target="_blank" rel="noopener noreferrer" class="nav-link">GitHub</a>
      </nav>

      <div class="header-controls">
        <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Toggle theme">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
        </button>
        <div class="lang-switch" role="group" aria-label="Language">
          <button type="button" class="lang-btn" data-lang="es" aria-pressed="true">ES</button>
          <button type="button" class="lang-btn" data-lang="en" aria-pressed="false">EN</button>
        </div>
      </div>
    </div>
  </header>

  <main class="article-shell">
    <a class="back-link" href="index.html" data-es="← Volver al subportal de Destacadas" data-en="← Back to Highlights Subportal">← Volver al subportal de Destacadas</a>

    <article class="article-card">
      <div class="article-meta">
        <span class="source-badge">{source_name}</span>
        <span class="cat-badge lang-es">{topic_es}</span>
        <span class="cat-badge lang-en" hidden>{topic_en}</span>
        <time datetime="{item['date']}" data-es="{date_es}" data-en="{date_en}">{date_es}</time>
      </div>

      <h1 class="article-headline lang-es">{title_es}</h1>
      <h1 class="article-headline lang-en" hidden>{title_en}</h1>

      <p class="article-deck lang-es">{sum_es}</p>
      <p class="article-deck lang-en" hidden>{sum_en}</p>

      {cover_block}
      {note_block_es}
      {note_block_en}

      <div class="article-cta-row lang-es">{''.join(links_es_html)}</div>
      <div class="article-cta-row lang-en" hidden>{''.join(links_en_html)}</div>

      <div class="article-body lang-es">{item['body_es_html']}</div>
      <div class="article-body lang-en" hidden>{item['body_en_html']}</div>
    </article>

    <nav class="post-nav" aria-label="Adjacent highlights">
      {nav_prev}
      {nav_next}
    </nav>

    <section class="comments-shell" id="commentsSection" data-page-id="highlight:{html.escape(item['slug'])}" aria-label="Comments"></section>
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <p>0utKast Dispatch · <a href="../index.html">videotutoriales.com</a> · <a href="../dispatches/index.html" data-es="Archivo" data-en="Archive">Archivo</a> · <a href="index.html" data-es="Destacadas" data-en="Highlights">Destacadas</a> · <a href="../community/index.html" data-es="Comunidad" data-en="Community">Comunidad</a> · <a href="../shorts/index.html" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a> · <a href="../feed.xml">RSS</a> · <a href="../books/index.html" data-es="Libros" data-en="Books">Libros</a> · <a href="https://videotutoriales.com/comics/">0utKast Comics</a></p>
    </div>
  </footer>

  <script>
    (() => {{
      const applyTheme = (th) => {{
        document.documentElement.dataset.theme = th;
        localStorage.setItem("outkast_theme", th);
      }};
      const applyLang = (lg) => {{
        document.documentElement.lang = lg;
        localStorage.setItem("outkast_lang", lg);
        document.querySelectorAll(".lang-es").forEach(el => el.hidden = (lg !== "es"));
        document.querySelectorAll(".lang-en").forEach(el => el.hidden = (lg !== "en"));
        document.querySelectorAll("[data-es]").forEach(el => {{ el.textContent = lg === "es" ? el.dataset.es : el.dataset.en; }});
        document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === lg ? "true" : "false"));
      }};
      const savedTheme = localStorage.getItem("outkast_theme") || "dark";
      applyTheme(savedTheme);
      $("themeToggleBtn")?.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
      function $(id) {{ return document.getElementById(id); }}
      const initLang = localStorage.getItem("outkast_lang") || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");
      applyLang(initLang);
      document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
    }})();
  </script>
  <script src="../js/community-config.js?v={cfg_v}"></script>
  <script src="../js/comments.js?v={comments_v}"></script>
  <script src="../js/webmcp.js?v={webmcp_v}" data-base="../" defer></script>
</body>
</html>
"""


def render_highlights_hub(highlights: list[dict], css_v: str, webmcp_v: str) -> str:
    """Render Layer 2 subportal page at highlights/index.html."""
    note_icon = (
        '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" '
        'stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path>'
        '<path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path></svg>'
    )
    cards_html: list[str] = []
    for item in highlights:
        slug = html.escape(item["slug"])
        source_name = html.escape(item["source"])
        source_url = html.escape(item["source_url"])
        date_es, date_en = format_date_localized(item["date"])
        topic_es = html.escape(item["topicLabel"]["es"])
        topic_en = html.escape(item["topicLabel"]["en"])
        title_es = html.escape(item["es"]["title"])
        title_en = html.escape(item["en"]["title"])
        sum_es = html.escape(item["es"]["summary"])
        sum_en = html.escape(item["en"]["summary"])
        note_es = html.escape(item["es"]["note"])
        note_en = html.escape(item["en"]["note"])
        tags_es = "".join(f'<span class="tag">{html.escape(t)}</span>' for t in item["es"]["tags"][:4])
        tags_en = "".join(f'<span class="tag">{html.escape(t)}</span>' for t in item["en"]["tags"][:4])

        search_es = html.escape(
            f"{item['es']['title']} {item['es']['summary']} {item['es']['note']} {item['source']} {' '.join(item['es']['tags'])}".lower()
        )
        search_en = html.escape(
            f"{item['en']['title']} {item['en']['summary']} {item['en']['note']} {item['source']} {' '.join(item['en']['tags'])}".lower()
        )

        img_html = (
            f'<a class="highlight-card-img" href="{slug}.html">'
            f'<img src="../{html.escape(item["image"])}" alt="{title_es}" loading="lazy" width="1280" height="720" />'
            f'</a>'
            if item["image"] else ""
        )
        note_html_es = (
            f'<div class="curator-note lang-es">'
            f'<span class="curator-note-label">{note_icon} Nota de 0utKast</span>'
            f'<p>{note_es}</p></div>'
            if note_es else ""
        )
        note_html_en = (
            f'<div class="curator-note lang-en" hidden>'
            f'<span class="curator-note-label">{note_icon} 0utKast\'s Note</span>'
            f'<p>{note_en}</p></div>'
            if note_en else ""
        )

        cards_html.append(
            f"""      <article class="highlight-card" data-topic="{html.escape(item['topic'])}" data-search-es="{search_es}" data-search-en="{search_en}">
        {img_html}
        <div class="highlight-card-body">
          <div>
            <div class="post-meta-row">
              <div class="badge-group">
                <span class="source-badge">{source_name}</span>
                <span class="cat-badge lang-es">{topic_es}</span>
                <span class="cat-badge lang-en" hidden>{topic_en}</span>
              </div>
              <time datetime="{item['date']}" data-es="{date_es}" data-en="{date_en}">{date_es}</time>
            </div>
            <h2 class="news-card-title lang-es"><a href="{slug}.html">{title_es}</a></h2>
            <h2 class="news-card-title lang-en" hidden><a href="{slug}.html">{title_en}</a></h2>
            <p class="news-card-sum lang-es">{sum_es}</p>
            <p class="news-card-sum lang-en" hidden>{sum_en}</p>
            {note_html_es}
            {note_html_en}
            <div class="tag-row lang-es">{tags_es}</div>
            <div class="tag-row lang-en" hidden>{tags_en}</div>
          </div>
          <div class="card-links">
            <a href="{slug}.html" data-es="Leer resumen →" data-en="Read summary →">Leer resumen →</a>
            <a href="{source_url}" target="_blank" rel="noopener noreferrer"><span data-es="Fuente" data-en="Source">Fuente</span>: {source_name} ↗</a>
          </div>
        </div>
      </article>"""
        )

    return f"""<!DOCTYPE html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Noticias y Enlaces Destacados — 0utKast Dispatch</title>
  <meta name="description" content="Subportal de noticias, lanzamientos y lecturas recomendadas de IA, O'Reilly y desarrollo comentadas por 0utKast." />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
  <link rel="alternate" type="application/rss+xml" title="0utKast Dispatch RSS" href="../feed.xml" />
  <link rel="alternate" type="text/plain" title="LLMs Index (llms.txt)" href="../llms.txt" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700;6..72,800&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../css/styles.css?v={css_v}" />
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="../index.html">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="16" rx="2"></rect>
            <line x1="7" y1="9" x2="17" y2="9"></line>
            <line x1="7" y1="13" x2="13" y2="13"></line>
          </svg>
        </span>
        <span class="brand-text">0UTKAST <span class="brand-accent">DISPATCH</span></span>
      </a>

      <nav class="main-nav" aria-label="Navigation">
        <a href="../index.html" class="nav-link" data-es="Portada" data-en="Front Page">Portada</a>
        <a href="index.html" class="nav-link is-current" data-es="Destacadas" data-en="Highlights">Destacadas</a>
        <a href="../community/index.html" class="nav-link" data-es="Comunidad" data-en="Community">Comunidad</a>
        <a href="../shorts/index.html" class="nav-link" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a>
        <a href="../games/index.html" class="nav-link" data-es="Juegos" data-en="Games">Juegos</a>
        <a href="../books/index.html" class="nav-link" data-es="Libros" data-en="Books">Libros</a>
        <a href="https://videotutoriales.com/comics/" class="nav-link" data-es="Cómics" data-en="Comics">Cómics</a>
        <a href="https://github.com/0utKast" target="_blank" rel="noopener noreferrer" class="nav-link">GitHub</a>
      </nav>

      <div class="header-controls">
        <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Toggle theme">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
        </button>
        <div class="lang-switch" role="group" aria-label="Language">
          <button type="button" class="lang-btn" data-lang="es" aria-pressed="true">ES</button>
          <button type="button" class="lang-btn" data-lang="en" aria-pressed="false">EN</button>
        </div>
      </div>
    </div>
  </header>

  <main class="page-main">
    <a class="back-link" href="../index.html" data-es="← Volver a La Central" data-en="← Back to Main Hub">← Volver a La Central</a>

    <section class="subportal-hero">
      <span class="section-kicker" data-es="RADAR EXTERNO · SELECCIÓN CURADA" data-en="EXTERNAL RADAR · CURATED PICKS">RADAR EXTERNO · SELECCIÓN CURADA</span>
      <h1 data-es="Noticias y Enlaces Destacados" data-en="Featured News &amp; Links">Noticias y Enlaces Destacados</h1>
      <p class="subportal-lead" data-es="Selección comentada de lanzamientos de IA, artículos de O'Reilly, herramientas y novedades de nuestro feed diario, con acceso directo a la fuente original y a nuestro análisis." data-en="Curated selection of AI releases, O'Reilly reads, developer tools, and daily feed picks with direct source links and personal commentary.">Selección comentada de lanzamientos de IA, artículos de O'Reilly, herramientas y novedades de nuestro feed diario, con acceso directo a la fuente original y a nuestro análisis.</p>
    </section>

    <div class="subportal-toolbar">
      <div class="subportal-search-row">
        <div class="subportal-search">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="search" id="hubSearchInput" aria-label="Search highlights" placeholder="Buscar destacadas..." data-es-ph="Buscar destacadas..." data-en-ph="Search highlights..." />
        </div>
        <span class="subportal-count" id="hubCount"></span>
      </div>

      <div class="filter-bar" id="hubFilterBar" role="group" aria-label="Highlights topic filter">
        <button type="button" class="highlight-filter-chip is-active" data-topic="all" data-es="Todas" data-en="All">Todas</button>
        <button type="button" class="highlight-filter-chip" data-topic="ia" data-es="IA" data-en="AI">IA</button>
        <button type="button" class="highlight-filter-chip" data-topic="oreilly" data-es="O'Reilly" data-en="O'Reilly">O'Reilly</button>
        <button type="button" class="highlight-filter-chip" data-topic="dev" data-es="Desarrollo" data-en="Dev &amp; Tools">Desarrollo</button>
        <button type="button" class="highlight-filter-chip" data-topic="open-source" data-es="Open Source" data-en="Open Source">Open Source</button>
      </div>
    </div>

    <div class="highlights-grid" id="hubGrid">
{chr(10).join(cards_html)}
    </div>
    <p id="hubEmpty" style="color:var(--text-dim)" hidden data-es="No hay enlaces destacados para ese filtro." data-en="No highlighted links match this filter.">No hay enlaces destacados para ese filtro.</p>
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <p>0utKast Dispatch · <a href="../index.html">videotutoriales.com</a> · <a href="../dispatches/index.html" data-es="Archivo" data-en="Archive">Archivo</a> · <a href="../community/index.html" data-es="Comunidad" data-en="Community">Comunidad</a> · <a href="../shorts/index.html" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a> · <a href="../feed.xml">RSS</a> · <a href="../books/index.html" data-es="Libros" data-en="Books">Libros</a> · <a href="https://videotutoriales.com/comics/">0utKast Comics</a></p>
    </div>
  </footer>

  <script>
    (() => {{
      let activeTopic = "all";
      let currentLang = "es";
      const $ = (id) => document.getElementById(id);

      const applyTheme = (th) => {{
        const val = th === "light" ? "light" : "dark";
        document.documentElement.dataset.theme = val;
        localStorage.setItem("outkast_theme", val);
      }};

      const applyFilter = () => {{
        const q = ($("hubSearchInput")?.value || "").trim().toLowerCase();
        const cards = Array.from(document.querySelectorAll("#hubGrid .highlight-card"));
        let shown = 0;
        cards.forEach((card) => {{
          const topicOk = activeTopic === "all" || card.dataset.topic === activeTopic;
          const hay = currentLang === "es" ? (card.dataset.searchEs || "") : (card.dataset.searchEn || "");
          const queryOk = !q || hay.includes(q);
          const visible = topicOk && queryOk;
          card.hidden = !visible;
          if (visible) shown += 1;
        }});
        const emptyEl = $("hubEmpty");
        if (emptyEl) emptyEl.hidden = shown > 0;
        const countEl = $("hubCount");
        if (countEl) {{
          countEl.textContent = currentLang === "es"
            ? `${{shown}} ${{shown === 1 ? "publicación" : "publicaciones"}}`
            : `${{shown}} ${{shown === 1 ? "highlight" : "highlights"}}`;
        }}
      }};

      const applyLang = (lg) => {{
        currentLang = lg === "en" ? "en" : "es";
        document.documentElement.lang = currentLang;
        localStorage.setItem("outkast_lang", currentLang);
        document.querySelectorAll(".lang-es").forEach(el => el.hidden = (currentLang !== "es"));
        document.querySelectorAll(".lang-en").forEach(el => el.hidden = (currentLang !== "en"));
        document.querySelectorAll("[data-es]").forEach(el => {{
          el.textContent = currentLang === "es" ? el.dataset.es : el.dataset.en;
        }});
        const inp = $("hubSearchInput");
        if (inp) inp.placeholder = currentLang === "es" ? inp.dataset.esPh : inp.dataset.enPh;
        document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === currentLang ? "true" : "false"));
        applyFilter();
      }};

      applyTheme(localStorage.getItem("outkast_theme") || "dark");
      $("themeToggleBtn")?.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
      const initLang = localStorage.getItem("outkast_lang") || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");
      applyLang(initLang);

      document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
      document.querySelectorAll(".highlight-filter-chip").forEach(chip => {{
        chip.addEventListener("click", () => {{
          activeTopic = chip.dataset.topic;
          document.querySelectorAll(".highlight-filter-chip").forEach(c => c.classList.toggle("is-active", c === chip));
          applyFilter();
        }});
      }});
      $("hubSearchInput")?.addEventListener("input", applyFilter);
    }})();
  </script>
  <script src="../js/webmcp.js?v={webmcp_v}" data-base="../" defer></script>
</body>
</html>
"""


def render_community_hub(css_v: str, cfg_v: str, forum_v: str, webmcp_v: str) -> str:
    """Render standalone Community Forum subportal at community/index.html."""
    return f"""<!DOCTYPE html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Comunidad y Foro General — 0utKast Dispatch</title>
  <meta name="description" content="Subportal de comunidad y foro abierto de 0utKast Dispatch: dudas, debate, mods, cómics, cortos 4K e IA local." />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
  <link rel="alternate" type="application/rss+xml" title="0utKast Dispatch RSS" href="../feed.xml" />
  <link rel="alternate" type="text/plain" title="LLMs Index (llms.txt)" href="../llms.txt" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700;6..72,800&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../css/styles.css?v={css_v}" />
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="../index.html">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="16" rx="2"></rect>
            <line x1="7" y1="9" x2="17" y2="9"></line>
            <line x1="7" y1="13" x2="13" y2="13"></line>
          </svg>
        </span>
        <span class="brand-text">0UTKAST <span class="brand-accent">DISPATCH</span></span>
      </a>

      <nav class="main-nav" aria-label="Navigation">
        <a href="../index.html" class="nav-link" data-es="Portada" data-en="Front Page">Portada</a>
        <a href="../highlights/index.html" class="nav-link" data-es="Destacadas" data-en="Highlights">Destacadas</a>
        <a href="index.html" class="nav-link is-current" data-es="Comunidad" data-en="Community">Comunidad</a>
        <a href="../shorts/index.html" class="nav-link" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a>
        <a href="../games/index.html" class="nav-link" data-es="Juegos" data-en="Games">Juegos</a>
        <a href="../books/index.html" class="nav-link" data-es="Libros" data-en="Books">Libros</a>
        <a href="https://videotutoriales.com/comics/" class="nav-link" data-es="Cómics" data-en="Comics">Cómics</a>
        <a href="https://github.com/0utKast" target="_blank" rel="noopener noreferrer" class="nav-link">GitHub</a>
      </nav>

      <div class="header-controls">
        <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Toggle theme">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
        </button>
        <div class="lang-switch" role="group" aria-label="Language">
          <button type="button" class="lang-btn" data-lang="es" aria-pressed="true">ES</button>
          <button type="button" class="lang-btn" data-lang="en" aria-pressed="false">EN</button>
        </div>
      </div>
    </div>
  </header>

  <main class="page-main">
    <a class="back-link" href="../index.html" data-es="← Volver a La Central" data-en="← Back to Main Hub">← Volver a La Central</a>

    <section class="subportal-hero">
      <span class="section-kicker" data-es="FORO ABIERTO · SIN REGISTRO" data-en="OPEN FORUM · NO SIGN-UP REQUIRED">FORO ABIERTO · SIN REGISTRO</span>
      <h1 data-es="Comunidad 0utKast" data-en="0utKast Community">Comunidad 0utKast</h1>
      <p class="subportal-lead" data-es="Espacio independiente de debate para compartir dudas sobre mods, cómics, cortos 4K, herramientas de IA y sugerencias para La Central." data-en="Independent discussion space to share questions about mods, comics, 4K shorts, AI tools, and ideas for the hub.">Espacio independiente de debate para compartir dudas sobre mods, cómics, cortos 4K, herramientas de IA y sugerencias para La Central.</p>
    </section>

    <section id="forumRoot" aria-label="Community Forum"></section>
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <p>0utKast Dispatch · <a href="../index.html">videotutoriales.com</a> · <a href="../dispatches/index.html" data-es="Archivo" data-en="Archive">Archivo</a> · <a href="../highlights/index.html" data-es="Destacadas" data-en="Highlights">Destacadas</a> · <a href="../shorts/index.html" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a> · <a href="../feed.xml">RSS</a> · <a href="../books/index.html" data-es="Libros" data-en="Books">Libros</a> · <a href="https://videotutoriales.com/comics/">0utKast Comics</a></p>
    </div>
  </footer>

  <script>
    (() => {{
      const applyTheme = (th) => {{
        const val = th === "light" ? "light" : "dark";
        document.documentElement.dataset.theme = val;
        localStorage.setItem("outkast_theme", val);
      }};
      const applyLang = (lg) => {{
        const val = lg === "en" ? "en" : "es";
        document.documentElement.lang = val;
        localStorage.setItem("outkast_lang", val);
        document.querySelectorAll("[data-es]").forEach(el => {{
          el.textContent = val === "es" ? el.dataset.es : el.dataset.en;
        }});
        document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === val ? "true" : "false"));
      }};
      applyTheme(localStorage.getItem("outkast_theme") || "dark");
      document.getElementById("themeToggleBtn")?.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
      const initLang = localStorage.getItem("outkast_lang") || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");
      applyLang(initLang);
      document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
    }})();
  </script>
  <script src="../js/community-config.js?v={cfg_v}"></script>
  <script src="../js/community.js?v={forum_v}"></script>
  <script src="../js/webmcp.js?v={webmcp_v}" data-base="../" defer></script>
</body>
</html>
"""


def render_shorts_hub(css_v: str, shorts_v: str, webmcp_v: str) -> str:
    """Render standalone 4K Animated Shorts cinema subportal at shorts/index.html."""
    return f"""<!DOCTYPE html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cortos Animados 4K (ES &amp; EN) — 0utKast Dispatch</title>
  <meta name="description" content="Sala de cortos animados en 4K UHD de 0utKast: Navidad en el Yermo (Fallout 4), El Secreto de Vasco (Starfield), El Credo de un Netrunner y Proyecto Ícaro en Español e Inglés." />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
  <link rel="alternate" type="application/rss+xml" title="0utKast Dispatch RSS" href="../feed.xml" />
  <link rel="alternate" type="text/plain" title="LLMs Index (llms.txt)" href="../llms.txt" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700;6..72,800&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../css/styles.css?v={css_v}" />
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="../index.html">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="16" rx="2"></rect>
            <line x1="7" y1="9" x2="17" y2="9"></line>
            <line x1="7" y1="13" x2="13" y2="13"></line>
          </svg>
        </span>
        <span class="brand-text">0UTKAST <span class="brand-accent">DISPATCH</span></span>
      </a>

      <nav class="main-nav" aria-label="Navigation">
        <a href="../index.html" class="nav-link" data-es="Portada" data-en="Front Page">Portada</a>
        <a href="../highlights/index.html" class="nav-link" data-es="Destacadas" data-en="Highlights">Destacadas</a>
        <a href="index.html" class="nav-link is-current" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a>
        <a href="../games/index.html" class="nav-link" data-es="Juegos" data-en="Games">Juegos</a>
        <a href="../community/index.html" class="nav-link" data-es="Comunidad" data-en="Community">Comunidad</a>
        <a href="../books/index.html" class="nav-link" data-es="Libros" data-en="Books">Libros</a>
        <a href="https://videotutoriales.com/comics/" class="nav-link" data-es="Cómics" data-en="Comics">Cómics</a>
        <a href="https://github.com/0utKast" target="_blank" rel="noopener noreferrer" class="nav-link">GitHub</a>
      </nav>

      <div class="header-controls">
        <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Toggle theme">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
        </button>
        <div class="lang-switch" role="group" aria-label="Language">
          <button type="button" class="lang-btn" data-lang="es" aria-pressed="true">ES</button>
          <button type="button" class="lang-btn" data-lang="en" aria-pressed="false">EN</button>
        </div>
      </div>
    </div>
  </header>

  <main class="page-main">
    <a class="back-link" href="../index.html" data-es="← Volver a La Central" data-en="← Back to Main Hub">← Volver a La Central</a>

    <section class="cinema-hero" id="shortsHero" aria-label="Featured 4K Animated Short"></section>

    <section class="news-section" aria-labelledby="shortsCatalogHeading">
      <div class="section-head">
        <div>
          <span class="section-kicker" data-es="SALA DE CINE 4K · ESPAÑOL E INGLÉS" data-en="4K CINEMA THEATER · SPANISH &amp; ENGLISH">SALA DE CINE 4K · ESPAÑOL E INGLÉS</span>
          <h2 class="section-title" id="shortsCatalogHeading" data-es="Catálogo de Cortos Animados" data-en="Animated Short Films Catalog">Catálogo de Cortos Animados</h2>
        </div>

        <div class="filter-bar" id="shortsFilterBar" role="group" aria-label="Language edition filter">
          <button type="button" class="filter-chip is-active" data-edition="all">Todas (8)</button>
          <button type="button" class="filter-chip" data-edition="es">Audio Español (4)</button>
          <button type="button" class="filter-chip" data-edition="en">English Audio (4)</button>
        </div>
      </div>

      <div class="shorts-grid" id="shortsGrid"></div>
    </section>
  </main>

  <div class="cinema-modal" id="cinemaModal" role="dialog" aria-modal="true" aria-labelledby="modalTitle" hidden>
    <div class="cinema-modal-box">
      <div class="cinema-modal-bar">
        <div class="cinema-modal-meta">
          <span class="cinema-modal-issue" id="modalIssue">SHORT #02 · 4K UHD</span>
          <h3 class="cinema-modal-title" id="modalTitle">El Credo de un Netrunner</h3>
        </div>
        <div class="cinema-modal-controls">
          <div class="cinema-seg-group" role="group" aria-label="Audio Edition">
            <button type="button" class="cinema-seg-btn" data-track="es">Español (ES)</button>
            <button type="button" class="cinema-seg-btn" data-track="en">English (EN)</button>
            <button type="button" class="cinema-seg-btn" data-track="trailer">Tráiler 4K</button>
          </div>
          <button type="button" class="icon-btn" id="modalCloseBtn" aria-label="Close player">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            <span id="modalCloseLabel">Cerrar</span>
          </button>
        </div>
      </div>
      <div class="cinema-video-wrap">
        <iframe id="modalIframe" src="about:blank" title="4K Short Film Player" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>
      </div>
      <div class="cinema-modal-foot">
        <a class="btn btn-secondary" id="modalComicLink" href="https://videotutoriales.com/comics/">Leer Cómic →</a>
        <a class="btn btn-primary" id="modalYtLink" href="#" target="_blank" rel="noopener noreferrer">YouTube ↗</a>
      </div>
    </div>
  </div>

  <footer class="site-footer">
    <div class="footer-inner">
      <p>0utKast Dispatch · <a href="../index.html">videotutoriales.com</a> · <a href="../dispatches/index.html" data-es="Archivo" data-en="Archive">Archivo</a> · <a href="../highlights/index.html" data-es="Destacadas" data-en="Highlights">Destacadas</a> · <a href="../community/index.html" data-es="Comunidad" data-en="Community">Comunidad</a> · <a href="../games/index.html" data-es="Juegos" data-en="Games">Juegos</a> · <a href="../feed.xml">RSS</a> · <a href="../books/index.html" data-es="Libros" data-en="Books">Libros</a> · <a href="https://videotutoriales.com/comics/">0utKast Comics</a></p>
    </div>
  </footer>

  <script>
    (() => {{
      const applyTheme = (th) => {{
        const val = th === "light" ? "light" : "dark";
        document.documentElement.dataset.theme = val;
        localStorage.setItem("outkast_theme", val);
      }};
      const applyLang = (lg) => {{
        const val = lg === "en" ? "en" : "es";
        document.documentElement.lang = val;
        localStorage.setItem("outkast_lang", val);
        document.querySelectorAll("[data-es]").forEach(el => {{
          el.textContent = val === "es" ? el.dataset.es : el.dataset.en;
        }});
        document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === val ? "true" : "false"));
      }};
      applyTheme(localStorage.getItem("outkast_theme") || "dark");
      document.getElementById("themeToggleBtn")?.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
      const initLang = localStorage.getItem("outkast_lang") || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");
      applyLang(initLang);
      document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
    }})();
  </script>
  <script src="../js/shorts.js?v={shorts_v}"></script>
  <script src="../js/webmcp.js?v={webmcp_v}" data-base="../" defer></script>
</body>
</html>
"""


def render_books_hub(css_v: str, books_v: str, webmcp_v: str) -> str:
    """Render standalone Books catalog subportal at books/index.html."""
    return f"""<!DOCTYPE html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Libros Ilustrados de París (ES / FR / EN) — 0utKast Dispatch</title>
  <meta name="description" content="Catálogo de libros ilustrados Guía de París escrita por alguien que nunca ha estado en París (Vols. 1–6) de Jesús Conde en Español, Francés e Inglés." />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
  <link rel="alternate" type="application/rss+xml" title="0utKast Dispatch RSS" href="../feed.xml" />
  <link rel="alternate" type="text/plain" title="LLMs Index (llms.txt)" href="../llms.txt" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700;6..72,800&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../css/styles.css?v={css_v}" />
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="../index.html">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="16" rx="2"></rect>
            <line x1="7" y1="9" x2="17" y2="9"></line>
            <line x1="7" y1="13" x2="13" y2="13"></line>
          </svg>
        </span>
        <span class="brand-text">0UTKAST <span class="brand-accent">DISPATCH</span></span>
      </a>

      <nav class="main-nav" aria-label="Navigation">
        <a href="../index.html" class="nav-link" data-es="Portada" data-en="Front Page">Portada</a>
        <a href="../highlights/index.html" class="nav-link" data-es="Destacadas" data-en="Highlights">Destacadas</a>
        <a href="../shorts/index.html" class="nav-link" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a>
        <a href="../games/index.html" class="nav-link" data-es="Juegos" data-en="Games">Juegos</a>
        <a href="index.html" class="nav-link is-current" data-es="Libros" data-en="Books">Libros</a>
        <a href="../community/index.html" class="nav-link" data-es="Comunidad" data-en="Community">Comunidad</a>
        <a href="https://videotutoriales.com/comics/" class="nav-link" data-es="Cómics" data-en="Comics">Cómics</a>
        <a href="https://github.com/0utKast" target="_blank" rel="noopener noreferrer" class="nav-link">GitHub</a>
      </nav>

      <div class="header-controls">
        <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Toggle theme">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
        </button>
        <div class="lang-switch" role="group" aria-label="Language">
          <button type="button" class="lang-btn" data-lang="es" aria-pressed="true">ES</button>
          <button type="button" class="lang-btn" data-lang="en" aria-pressed="false">EN</button>
        </div>
      </div>
    </div>
  </header>

  <main class="page-main">
    <a class="back-link" href="../index.html" data-es="← Volver a La Central" data-en="← Back to Main Hub">← Volver a La Central</a>

    <nav class="books-subnav" id="booksSubnav" aria-label="Books subsections" hidden></nav>

    <section class="cinema-hero" id="booksHero" aria-label="Paris Illustrated Books Series"></section>

    <section class="news-section" aria-labelledby="booksCatalogHeading">
      <div class="section-head">
        <div>
          <span class="section-kicker" data-es="COLECCIÓN DE PARÍS · ESPAÑOL, FRANCÉS E INGLÉS" data-en="PARIS COLLECTION · SPANISH, FRENCH &amp; ENGLISH">COLECCIÓN DE PARÍS · ESPAÑOL, FRANCÉS E INGLÉS</span>
          <h2 class="section-title" id="booksCatalogHeading" data-es="Catálogo Completo por Volumen e Idioma" data-en="Full Catalog by Volume &amp; Language">Catálogo Completo por Volumen e Idioma</h2>
        </div>

        <div class="filter-bar" id="booksFilterBar" role="group" aria-label="Book language filter">
          <button type="button" class="filter-chip is-active" data-edition="all">Todas (18)</button>
          <button type="button" class="filter-chip" data-edition="es">Español (ES) (6)</button>
          <button type="button" class="filter-chip" data-edition="fr">Français (FR) (6)</button>
          <button type="button" class="filter-chip" data-edition="en">English (EN) (6)</button>
        </div>
      </div>

      <div class="books-grid" id="booksGrid"></div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <p>0utKast Dispatch · <a href="../index.html">videotutoriales.com</a> · <a href="../dispatches/index.html" data-es="Archivo" data-en="Archive">Archivo</a> · <a href="../highlights/index.html" data-es="Destacadas" data-en="Highlights">Destacadas</a> · <a href="../shorts/index.html" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a> · <a href="../games/index.html" data-es="Juegos" data-en="Games">Juegos</a> · <a href="../community/index.html" data-es="Comunidad" data-en="Community">Comunidad</a> · <a href="../feed.xml">RSS</a> · <a href="https://videotutoriales.com/comics/">0utKast Comics</a></p>
    </div>
  </footer>

  <script>
    (() => {{
      const applyTheme = (th) => {{
        const val = th === "light" ? "light" : "dark";
        document.documentElement.dataset.theme = val;
        localStorage.setItem("outkast_theme", val);
      }};
      const applyLang = (lg) => {{
        const val = lg === "en" ? "en" : "es";
        document.documentElement.lang = val;
        localStorage.setItem("outkast_lang", val);
        document.querySelectorAll("[data-es]").forEach(el => {{
          el.textContent = val === "es" ? el.dataset.es : el.dataset.en;
        }});
        document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === val ? "true" : "false"));
      }};
      applyTheme(localStorage.getItem("outkast_theme") || "dark");
      document.getElementById("themeToggleBtn")?.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
      const initLang = localStorage.getItem("outkast_lang") || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");
      applyLang(initLang);
      document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
    }})();
  </script>
  <script src="../js/books.js?v={books_v}"></script>
  <script src="../js/webmcp.js?v={webmcp_v}" data-base="../" defer></script>
</body>
</html>
"""


def render_paris_guides_hub(css_v: str, paris_guides_v: str, webmcp_v: str, is_public: bool = False) -> str:
    """Render Paris Guides Web Reader + Audiobook subportal at books/guias-paris/index.html."""
    robots_meta = "" if is_public else '\n  <meta name="robots" content="noindex, nofollow, noarchive" />'
    return f"""<!DOCTYPE html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />{robots_meta}
  <title>Guías de París — Lector Web con Audiolibro | 0utKast Dispatch</title>
  <meta name="description" content="Subapartado de lectura y escucha en navegador para las Guías de París (PDF optimizado + audiolibro documental sincronizado)." />
  <link rel="icon" type="image/svg+xml" href="../../favicon.svg" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700;6..72,800&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../../css/styles.css?v={css_v}" />
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="../../index.html">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="16" rx="2"></rect>
            <line x1="7" y1="9" x2="17" y2="9"></line>
            <line x1="7" y1="13" x2="13" y2="13"></line>
          </svg>
        </span>
        <span class="brand-text">0UTKAST <span class="brand-accent">DISPATCH</span></span>
      </a>

      <nav class="main-nav" aria-label="Navigation">
        <a href="../../index.html" class="nav-link" data-es="Portada" data-en="Front Page">Portada</a>
        <a href="../../highlights/index.html" class="nav-link" data-es="Destacadas" data-en="Highlights">Destacadas</a>
        <a href="../../shorts/index.html" class="nav-link" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a>
        <a href="../../games/index.html" class="nav-link" data-es="Juegos" data-en="Games">Juegos</a>
        <a href="../index.html" class="nav-link is-current" data-es="Libros" data-en="Books">Libros</a>
        <a href="../../community/index.html" class="nav-link" data-es="Comunidad" data-en="Community">Comunidad</a>
        <a href="https://videotutoriales.com/comics/" class="nav-link" data-es="Cómics" data-en="Comics">Cómics</a>
        <a href="https://github.com/0utKast" target="_blank" rel="noopener noreferrer" class="nav-link">GitHub</a>
      </nav>

      <div class="header-controls">
        <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Toggle theme">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
        </button>
        <div class="lang-switch" role="group" aria-label="Language">
          <button type="button" class="lang-btn" data-lang="es" aria-pressed="true">ES</button>
          <button type="button" class="lang-btn" data-lang="en" aria-pressed="false">EN</button>
        </div>
      </div>
    </div>
  </header>

  <main class="page-main">
    <a class="back-link" href="../index.html" data-es="← Volver a Libros" data-en="← Back to Books">← Volver a Libros</a>

    <nav class="books-subnav" aria-label="Books subsections">
      <a class="books-subnav-link" href="../index.html" data-es="Catálogo Amazon Kindle" data-en="Amazon Kindle Catalog">Catálogo Amazon Kindle</a>
      <a class="books-subnav-link is-active" href="index.html" data-es="Guías de París · Lector Web + Audio" data-en="Paris Guides · Web Reader &amp; Audio">Guías de París · Lector Web + Audio</a>
    </nav>

    <section id="parisGuidesGate" aria-label="Private access gate" hidden></section>

    <div id="parisGuidesContent" hidden>
      <div class="paris-session-bar" id="parisSessionBar" hidden></div>
      <section class="cinema-hero" id="parisGuidesHero" aria-label="Paris Guides Web Reader"></section>

      <section class="news-section" aria-labelledby="parisGuidesHeading">
        <div class="section-head">
          <div>
            <span class="section-kicker" data-es="PDF EN ALTA DEFINICIÓN + AUDIOLIBRO QWEN3-TTS" data-en="HIGH-DPI PDF + QWEN3-TTS AUDIOBOOK">PDF EN ALTA DEFINICIÓN + AUDIOLIBRO QWEN3-TTS</span>
            <h2 class="section-title" id="parisGuidesHeading" data-es="Biblioteca Interactiva por Barrio" data-en="Interactive Library by District">Biblioteca Interactiva por Barrio</h2>
          </div>

          <div class="filter-bar" id="parisFilterBar" role="group" aria-label="Paris district filter">
            <button type="button" class="filter-chip is-active" data-arr="all">Todos</button>
            <button type="button" class="filter-chip" data-arr="1er">1er Arr.</button>
            <button type="button" class="filter-chip" data-arr="2e">2e Arr.</button>
            <button type="button" class="filter-chip" data-arr="3e">3e Arr.</button>
          </div>
        </div>

        <div class="paris-guides-grid" id="parisGuidesGrid"></div>
      </section>
    </div>
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <p>0utKast Dispatch · <a href="../../index.html">videotutoriales.com</a> · <a href="../index.html" data-es="Libros" data-en="Books">Libros</a> · <a href="../../shorts/index.html" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a> · <a href="../../games/index.html" data-es="Juegos" data-en="Games">Juegos</a> · <a href="../../community/index.html" data-es="Comunidad" data-en="Community">Comunidad</a> · <a href="https://videotutoriales.com/comics/">0utKast Comics</a></p>
    </div>
  </footer>

  <script>
    (() => {{
      const applyTheme = (th) => {{
        const val = th === "light" ? "light" : "dark";
        document.documentElement.dataset.theme = val;
        localStorage.setItem("outkast_theme", val);
      }};
      const applyLang = (lg) => {{
        const val = lg === "en" ? "en" : "es";
        document.documentElement.lang = val;
        localStorage.setItem("outkast_lang", val);
        document.querySelectorAll("[data-es]").forEach(el => {{
          el.textContent = val === "es" ? el.dataset.es : el.dataset.en;
        }});
        document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === val ? "true" : "false"));
      }};
      applyTheme(localStorage.getItem("outkast_theme") || "dark");
      document.getElementById("themeToggleBtn")?.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
      const initLang = localStorage.getItem("outkast_lang") || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");
      applyLang(initLang);
      document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
    }})();
  </script>
  <script src="../../js/paris-guides.js?v={paris_guides_v}"></script>
  <script src="../../js/webmcp.js?v={webmcp_v}" data-base="../../" defer></script>
</body>
</html>
"""


def render_dispatches_hub(css_v: str, dispatches_v: str, webmcp_v: str) -> str:
    """Render standalone full chronological Dispatches Archive with pagination at dispatches/index.html."""
    return f"""<!DOCTYPE html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Lista Completa de Despachos — 0utKast Dispatch</title>
  <meta name="description" content="Hemeroteca cronológica y paginada de todos los despachos, mods, cómics, cortos 4K, libros, herramientas y destacadas de 0utKast Dispatch." />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
  <link rel="alternate" type="application/rss+xml" title="0utKast Dispatch RSS" href="../feed.xml" />
  <link rel="alternate" type="text/plain" title="LLMs Index (llms.txt)" href="../llms.txt" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700;6..72,800&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../css/styles.css?v={css_v}" />
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="../index.html">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="16" rx="2"></rect>
            <line x1="7" y1="9" x2="17" y2="9"></line>
            <line x1="7" y1="13" x2="13" y2="13"></line>
          </svg>
        </span>
        <span class="brand-text">0UTKAST <span class="brand-accent">DISPATCH</span></span>
      </a>

      <nav class="main-nav" aria-label="Navigation">
        <a href="../index.html" class="nav-link" data-es="Portada" data-en="Front Page">Portada</a>
        <a href="../highlights/index.html" class="nav-link" data-es="Destacadas" data-en="Highlights">Destacadas</a>
        <a href="../shorts/index.html" class="nav-link" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a>
        <a href="../games/index.html" class="nav-link" data-es="Juegos" data-en="Games">Juegos</a>
        <a href="../books/index.html" class="nav-link" data-es="Libros" data-en="Books">Libros</a>
        <a href="../community/index.html" class="nav-link" data-es="Comunidad" data-en="Community">Comunidad</a>
        <a href="https://videotutoriales.com/comics/" class="nav-link" data-es="Cómics" data-en="Comics">Cómics</a>
        <a href="https://github.com/0utKast" target="_blank" rel="noopener noreferrer" class="nav-link">GitHub</a>
      </nav>

      <div class="header-controls">
        <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Toggle theme">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
        </button>
        <div class="lang-switch" role="group" aria-label="Language">
          <button type="button" class="lang-btn" data-lang="es" aria-pressed="true">ES</button>
          <button type="button" class="lang-btn" data-lang="en" aria-pressed="false">EN</button>
        </div>
      </div>
    </div>
  </header>

  <main class="page-main">
    <a class="back-link" href="../index.html" data-es="← Volver a La Central" data-en="← Back to Main Hub">← Volver a La Central</a>

    <section class="subportal-hero">
      <span class="section-kicker" data-es="HEMEROTECA CRONOLÓGICA · TODOS LOS DESPACHOS" data-en="CHRONOLOGICAL ARCHIVE · ALL DISPATCHES">HEMEROTECA CRONOLÓGICA · TODOS LOS DESPACHOS</span>
      <h1 data-es="Lista Completa de Despachos" data-en="Full Dispatches Archive">Lista Completa de Despachos</h1>
      <p class="subportal-lead" data-es="Archivo cronológico unificado con todos los lanzamientos propios y noticias destacadas publicadas en La Central, con búsqueda, filtro por categoría y navegación paginada." data-en="Unified chronological archive of every release, dispatch, and curated highlight published in the hub, with live search, category filtering, and paginated browsing.">Archivo cronológico unificado con todos los lanzamientos propios y noticias destacadas publicadas en La Central, con búsqueda, filtro por categoría y navegación paginada.</p>
    </section>

    <div class="subportal-toolbar" id="dispatchesToolbar">
      <div class="subportal-search-row">
        <div class="subportal-search">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="search" id="dispatchesSearchInput" aria-label="Search dispatches" placeholder="Buscar despachos..." data-es-ph="Buscar despachos..." data-en-ph="Search dispatches..." />
        </div>
        <span class="subportal-count" id="dispatchesCount"></span>
        <label class="subportal-perpage">
          <span id="dispatchesPerPageLabel" data-es="Por página" data-en="Per page">Por página</span>
          <select id="dispatchesPerPage" aria-labelledby="dispatchesPerPageLabel">
            <option value="10" selected>10</option>
            <option value="20">20</option>
            <option value="50">50</option>
          </select>
        </label>
      </div>

      <div class="filter-bar" id="dispatchesFilterBar" role="group" aria-label="Dispatches category filter">
        <button type="button" class="filter-chip is-active" data-cat="all" data-es="Todas" data-en="All">Todas</button>
        <button type="button" class="filter-chip" data-cat="mods" data-es="Mods" data-en="Mods">Mods</button>
        <button type="button" class="filter-chip" data-cat="comics" data-es="Cómics" data-en="Comics">Cómics</button>
        <button type="button" class="filter-chip" data-cat="cortos" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</button>
        <button type="button" class="filter-chip" data-cat="juegos" data-es="Juegos" data-en="Games">Juegos</button>
        <button type="button" class="filter-chip" data-cat="libros" data-es="Libros" data-en="Books">Libros</button>
        <button type="button" class="filter-chip" data-cat="ia-cursos" data-es="IA &amp; Cursos" data-en="AI &amp; Courses">IA &amp; Cursos</button>
        <button type="button" class="filter-chip" data-cat="herramientas" data-es="Herramientas" data-en="Tools">Herramientas</button>
        <button type="button" class="filter-chip" data-cat="destacadas" data-es="Destacadas" data-en="Highlights">Destacadas</button>
      </div>
    </div>

    <div class="dispatch-list" id="dispatchesList" aria-live="polite"></div>
    <p id="dispatchesEmpty" style="color:var(--text-dim)" hidden data-es="No hay despachos para ese filtro." data-en="No dispatches match this filter.">No hay despachos para ese filtro.</p>
    <nav class="pagination-bar" id="dispatchesPagination" aria-label="Pagination" hidden></nav>
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <p>0utKast Dispatch · <a href="../index.html">videotutoriales.com</a> · <a href="../highlights/index.html" data-es="Destacadas" data-en="Highlights">Destacadas</a> · <a href="../shorts/index.html" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a> · <a href="../games/index.html" data-es="Juegos" data-en="Games">Juegos</a> · <a href="../books/index.html" data-es="Libros" data-en="Books">Libros</a> · <a href="../community/index.html" data-es="Comunidad" data-en="Community">Comunidad</a> · <a href="../feed.xml">RSS</a> · <a href="https://videotutoriales.com/comics/">0utKast Comics</a></p>
    </div>
  </footer>

  <script>
    (() => {{
      const applyTheme = (th) => {{
        const val = th === "light" ? "light" : "dark";
        document.documentElement.dataset.theme = val;
        localStorage.setItem("outkast_theme", val);
      }};
      const applyLang = (lg) => {{
        const val = lg === "en" ? "en" : "es";
        document.documentElement.lang = val;
        localStorage.setItem("outkast_lang", val);
        document.querySelectorAll("[data-es]").forEach(el => {{
          el.textContent = val === "es" ? el.dataset.es : el.dataset.en;
        }});
        const inp = document.getElementById("dispatchesSearchInput");
        if (inp) inp.placeholder = val === "es" ? inp.dataset.esPh : inp.dataset.enPh;
        document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === val ? "true" : "false"));
      }};
      applyTheme(localStorage.getItem("outkast_theme") || "dark");
      document.getElementById("themeToggleBtn")?.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
      const initLang = localStorage.getItem("outkast_lang") || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");
      applyLang(initLang);
      document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
    }})();
  </script>
  <script src="../js/dispatches.js?v={dispatches_v}"></script>
  <script src="../js/webmcp.js?v={webmcp_v}" data-base="../" defer></script>
</body>
</html>
"""


def render_games_hub(css_v: str, games_v: str, webmcp_v: str) -> str:
    """Render standalone 3D WebGPU Games catalog subportal at games/index.html."""
    return f"""<!DOCTYPE html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Juegos WebGPU e IA Local en el Navegador — 0utKast Dispatch</title>
  <meta name="description" content="Sección de juegos web creados por 0utKast con WebGPU, IA generativa local en el navegador y Unreal Engine 5.9: juega en Chrome o Edge sin descargas ni instalación." />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
  <link rel="alternate" type="application/rss+xml" title="0utKast Dispatch RSS" href="../feed.xml" />
  <link rel="alternate" type="text/plain" title="LLMs Index (llms.txt)" href="../llms.txt" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700;6..72,800&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../css/styles.css?v={css_v}" />
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="../index.html">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="16" rx="2"></rect>
            <line x1="7" y1="9" x2="17" y2="9"></line>
            <line x1="7" y1="13" x2="13" y2="13"></line>
          </svg>
        </span>
        <span class="brand-text">0UTKAST <span class="brand-accent">DISPATCH</span></span>
      </a>

      <nav class="main-nav" aria-label="Navigation">
        <a href="../index.html" class="nav-link" data-es="Portada" data-en="Front Page">Portada</a>
        <a href="../highlights/index.html" class="nav-link" data-es="Destacadas" data-en="Highlights">Destacadas</a>
        <a href="../shorts/index.html" class="nav-link" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a>
        <a href="index.html" class="nav-link is-current" data-es="Juegos" data-en="Games">Juegos</a>
        <a href="../books/index.html" class="nav-link" data-es="Libros" data-en="Books">Libros</a>
        <a href="../community/index.html" class="nav-link" data-es="Comunidad" data-en="Community">Comunidad</a>
        <a href="https://videotutoriales.com/comics/" class="nav-link" data-es="Cómics" data-en="Comics">Cómics</a>
        <a href="https://github.com/0utKast" target="_blank" rel="noopener noreferrer" class="nav-link">GitHub</a>
      </nav>

      <div class="header-controls">
        <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Toggle theme">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
        </button>
        <div class="lang-switch" role="group" aria-label="Language">
          <button type="button" class="lang-btn" data-lang="es" aria-pressed="true">ES</button>
          <button type="button" class="lang-btn" data-lang="en" aria-pressed="false">EN</button>
        </div>
      </div>
    </div>
  </header>

  <main class="page-main">
    <a class="back-link" href="../index.html" data-es="← Volver a La Central" data-en="← Back to Main Hub">← Volver a La Central</a>

    <section class="cinema-hero" id="gamesHero" aria-label="Featured WebGPU Game"></section>

    <section class="news-section" aria-labelledby="gamesCatalogHeading">
      <div class="section-head">
        <div>
          <span class="section-kicker" data-es="CATÁLOGO INTERACTIVO · WEBGPU + IA LOCAL + UNREAL ENGINE" data-en="INTERACTIVE CATALOG · WEBGPU + LOCAL AI + UNREAL ENGINE">CATÁLOGO INTERACTIVO · WEBGPU + IA LOCAL + UNREAL ENGINE</span>
          <h2 class="section-title" id="gamesCatalogHeading" data-es="Juegos Disponibles en el Navegador" data-en="Playable Browser Games Catalog">Juegos Disponibles en el Navegador</h2>
        </div>

        <div class="filter-bar" id="gamesFilterBar" role="group" aria-label="Game technology filter">
          <button type="button" class="filter-chip is-active" data-filter="all">Todos</button>
          <button type="button" class="filter-chip" data-filter="webgpu">WebGPU</button>
          <button type="button" class="filter-chip" data-filter="webgpu-ai">IA Local (WebGPU)</button>
          <button type="button" class="filter-chip" data-filter="ue5">Unreal Engine 5.9</button>
        </div>
      </div>

      <div class="games-grid" id="gamesGrid"></div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <p>0utKast Dispatch · <a href="../index.html">videotutoriales.com</a> · <a href="../dispatches/index.html" data-es="Archivo" data-en="Archive">Archivo</a> · <a href="../highlights/index.html" data-es="Destacadas" data-en="Highlights">Destacadas</a> · <a href="../shorts/index.html" data-es="Cortos 4K" data-en="4K Shorts">Cortos 4K</a> · <a href="../books/index.html" data-es="Libros" data-en="Books">Libros</a> · <a href="../community/index.html" data-es="Comunidad" data-en="Community">Comunidad</a> · <a href="../feed.xml">RSS</a> · <a href="https://videotutoriales.com/comics/">0utKast Comics</a></p>
    </div>
  </footer>

  <script>
    (() => {{
      const applyTheme = (th) => {{
        const val = th === "light" ? "light" : "dark";
        document.documentElement.dataset.theme = val;
        localStorage.setItem("outkast_theme", val);
      }};
      const applyLang = (lg) => {{
        const val = lg === "en" ? "en" : "es";
        document.documentElement.lang = val;
        localStorage.setItem("outkast_lang", val);
        document.querySelectorAll("[data-es]").forEach(el => {{
          el.textContent = val === "es" ? el.dataset.es : el.dataset.en;
        }});
        document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === val ? "true" : "false"));
      }};
      applyTheme(localStorage.getItem("outkast_theme") || "dark");
      document.getElementById("themeToggleBtn")?.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
      const initLang = localStorage.getItem("outkast_lang") || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");
      applyLang(initLang);
      document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
    }})();
  </script>
  <script src="../js/games.js?v={games_v}"></script>
  <script src="../js/webmcp.js?v={webmcp_v}" data-base="../" defer></script>
</body>
</html>
"""


def write_llms_txt(
    posts: list[dict],
    highlights: list[dict],
    shorts_payload: dict | None,
    books_payload: dict | None,
    games_payload: dict | None,
    repos: list[dict],
    now_utc: str,
) -> None:
    """Generate a structured Markdown index at /llms.txt for HTTP/CLI/local LLM agents."""
    lines: list[str] = [
        "# 0utKast Dispatch — videotutoriales.com",
        "",
        "> Bilingual (ES / EN) static hub by 0utKast (Jesús Conde) covering open-permissions video game mods (Fallout 4, Starfield, Cyberpunk 2077, Minecraft), free digital graphic novels, 4K animated short films, WebGPU 3D browser games, Paris illustrated books, and local AI engineering courses.",
        "",
        f"- **Canonical URL:** {SITE_URL}/",
        f"- **Updated:** {now_utc}",
        "- **Languages:** Spanish (`es`) and English (`en`)",
        "",
        "## Agent-Native Access (WebMCP & Static JSON)",
        f"- **Structured Markdown Index:** [{SITE_URL}/llms.txt]({SITE_URL}/llms.txt)",
        f"- **RSS 2.0 Feed:** [{SITE_URL}/feed.xml]({SITE_URL}/feed.xml)",
        f"- **Dispatches JSON:** [{SITE_URL}/data/news.json]({SITE_URL}/data/news.json)",
        f"- **Curated Highlights JSON:** [{SITE_URL}/data/highlights.json]({SITE_URL}/data/highlights.json)",
        f"- **4K Animated Shorts JSON:** [{SITE_URL}/data/shorts.json]({SITE_URL}/data/shorts.json)",
        f"- **Graphic Novels JSON (0utKast Comics):** [{SITE_URL}/comics/data/catalog.json]({SITE_URL}/comics/data/catalog.json)",
        f"- **WebGPU Games JSON:** [{SITE_URL}/data/games.json]({SITE_URL}/data/games.json)",
        f"- **Paris Books JSON:** [{SITE_URL}/data/books.json]({SITE_URL}/data/books.json)",
        f"- **Live GitHub Radar JSON:** [{SITE_URL}/data/repos_live.json]({SITE_URL}/data/repos_live.json)",
        f"- **Browser WebMCP Script (`document.modelContext`):** [{SITE_URL}/js/webmcp.js]({SITE_URL}/js/webmcp.js) — registers 6 read-only tools (`search_dispatches`, `get_dispatch`, `list_4k_shorts`, `list_comics`, `list_books_and_games`, `list_github_repos`).",
        "",
        "## Main Portals",
        f"- [Portada / Front Page]({SITE_URL}/): Lead story, latest chronological wire, filterable catalog, and live GitHub radar.",
        f"- [Archivo Paginado / Full Dispatches Archive]({SITE_URL}/dispatches/): Chronological paginated list of every dispatch and highlight.",
        f"- [Destacadas / Curated Highlights]({SITE_URL}/highlights/): External AI/O'Reilly/dev picks with curator commentary.",
        f"- [Sala de Cortos 4K / 4K Animated Shorts Theater]({SITE_URL}/shorts/): Free bilingual 4K UHD animated films.",
        f"- [0utKast Comics]({SITE_URL}/comics/): Free bilingual graphic novel reader + PDF/CBZ releases.",
        f"- [Juegos WebGPU / Browser Games]({SITE_URL}/games/): WebGPU + local generative AI strategy games (Civ2Web Beta) and Unreal Engine 5.9 WebGPU titles playable in desktop Chrome/Edge.",
        f"- [Libros de París / Illustrated Paris Guides]({SITE_URL}/books/): 6-volume series in ES/FR/EN on Amazon Kindle.",
        *(
            [f"- [Guías de París — Lector Web + Audiolibro]({SITE_URL}/books/guias-paris/): Interactive PDF + synchronized audiobook reader in browser."]
            if (books_payload or {}).get("parisWebGuides", {}).get("public")
            else []
        ),
        f"- [Comunidad / Open Community Forum]({SITE_URL}/community/): Open discussion threads without registration.",
        "",
    ]

    shorts_list = (shorts_payload or {}).get("shorts", [])
    if shorts_list:
        lines.append("## 4K Animated Short Films")
        for s in shorts_list:
            es_t = (s.get("es") or {}).get("title", s["slug"])
            en_t = (s.get("en") or {}).get("title", s["slug"])
            dur_es = (s.get("es") or {}).get("duration", "")
            dur_en = (s.get("en") or {}).get("duration", "")
            lk = s.get("links") or {}
            extras = [f"[4K Cinema]({SITE_URL}/shorts/#watch/{s['slug']}/es)"]
            if (s.get("es") or {}).get("youtubeId"):
                extras.append(f"[YouTube ES ({dur_es})](https://youtu.be/{s['es']['youtubeId']})")
            if (s.get("en") or {}).get("youtubeId"):
                extras.append(f"[YouTube EN ({dur_en})](https://youtu.be/{s['en']['youtubeId']})")
            if lk.get("comicEs"):
                extras.append(f"[Comic ES]({lk['comicEs']})")
            if lk.get("nexus"):
                extras.append(f"[Nexus Mod]({lk['nexus']})")
            lines.append(f"- **Short #{s.get('issueNumber', '')} — {es_t} / {en_t}** ({s.get('universe', '')}): " + " · ".join(extras))
        lines.append("")

    games_list = (games_payload or {}).get("games", [])
    if games_list:
        lines.append("## Playable WebGPU Games")
        for g in games_list:
            es_m = g.get("es") or {}
            en_m = g.get("en") or {}
            lines.append(
                f"- [{es_m.get('title', g['slug'])} / {en_m.get('title', g['slug'])}]({g.get('playUrl', f'{SITE_URL}/games/')}) "
                f"({g.get('engine', '')} · {g.get('runtime', '')}): {en_m.get('summary', '')}"
            )
        lines.append("")

    books_list = (books_payload or {}).get("books", [])
    if books_list:
        lines.append("## Illustrated Books (Guía de París, Vols. 1–6)")
        series = (books_payload or {}).get("series", {})
        if series.get("es", {}).get("url"):
            lines.append(f"- **Series ES (Kindle):** {series['es']['url']}")
        if series.get("fr", {}).get("url"):
            lines.append(f"- **Series FR (Kindle):** {series['fr']['url']}")
        if series.get("en", {}).get("url"):
            lines.append(f"- **Series EN (Kindle):** {series['en']['url']}")
        for b in books_list:
            es_t = (b.get("es") or {}).get("title", b["slug"])
            lines.append(f"- Vol. {b.get('volumeNumber', '')} ({b.get('arrondissement', '')}): {es_t}")
        lines.append("")

    lines.append("## Latest Dispatches")
    for p in posts:
        es_m = p.get("es") or {}
        en_m = p.get("en") or {}
        lines.append(
            f"- **{p['date']}** [`{p['category']}`] [{es_m.get('title', p['slug'])}]({SITE_URL}/{p['url']}) "
            f"*(EN: {en_m.get('title', '')})* — {es_m.get('summary', '')}"
        )
    lines.append("")

    if highlights:
        lines.append("## Curated Highlights")
        for h in highlights:
            es_m = h.get("es") or {}
            en_m = h.get("en") or {}
            lines.append(
                f"- **{h['date']}** [`{h.get('source', '')}`] [{es_m.get('title', h['slug'])}]({SITE_URL}/{h['url']}) "
                f"*(EN: {en_m.get('title', '')})* — {es_m.get('summary', '')}"
            )
        lines.append("")

    if repos:
        lines.append("## Active Public GitHub Repositories")
        for r in repos[:15]:
            desc = (r.get("description") or "GitHub Repository").strip()
            lines.append(f"- [{r['name']}]({r['url']}) (`{r.get('language', 'Multi')}`, pushed `{r.get('pushedAt', '')}`): {desc}")
        lines.append("")

    (ROOT / "llms.txt").write_text("\n".join(lines), encoding="utf-8")


def write_rss_and_sitemap(posts: list[dict], highlights: list[dict], include_paris_guides: bool = False) -> None:
    feed_entries = []
    url_entries = [
        f"  <url><loc>{SITE_URL}/</loc><priority>1.0</priority></url>",
        f"  <url><loc>{SITE_URL}/dispatches/</loc><priority>0.9</priority></url>",
        f"  <url><loc>{SITE_URL}/highlights/</loc><priority>0.9</priority></url>",
        f"  <url><loc>{SITE_URL}/shorts/</loc><priority>0.9</priority></url>",
        f"  <url><loc>{SITE_URL}/games/</loc><priority>0.9</priority></url>",
        f"  <url><loc>{SITE_URL}/books/</loc><priority>0.9</priority></url>",
        *(
            [f"  <url><loc>{SITE_URL}/books/guias-paris/</loc><priority>0.9</priority></url>"]
            if include_paris_guides
            else []
        ),
        f"  <url><loc>{SITE_URL}/community/</loc><priority>0.85</priority></url>",
    ]
    for p in posts:
        feed_entries.append((p["published_at"], p["es"]["title"], f"{SITE_URL}/{p['url']}", p["es"]["summary"]))
        url_entries.append(
            f"  <url><loc>{SITE_URL}/{p['url']}</loc><lastmod>{p['date']}</lastmod><priority>0.8</priority></url>"
        )
    for h in highlights:
        feed_entries.append((h["published_at"], f"[Destacada] {h['es']['title']}", f"{SITE_URL}/{h['url']}", h["es"]["summary"]))
        url_entries.append(
            f"  <url><loc>{SITE_URL}/{h['url']}</loc><lastmod>{h['date']}</lastmod><priority>0.7</priority></url>"
        )

    feed_entries.sort(key=lambda x: (x[0], x[2]), reverse=True)
    rss_items = []
    for ts_str, raw_title, link, raw_desc in feed_entries:
        dt = (
            datetime.strptime(ts_str, "%Y-%m-%dT%H:%M:%SZ")
            if "T" in ts_str
            else datetime.strptime(ts_str, "%Y-%m-%d")
        ).replace(tzinfo=timezone.utc)
        pub_date = email.utils.format_datetime(dt)
        rss_items.append(
            "    <item>\n"
            f"      <title>{html.escape(raw_title)}</title>\n"
            f"      <link>{html.escape(link)}</link>\n"
            f"      <guid>{html.escape(link)}</guid>\n"
            f"      <pubDate>{pub_date}</pubDate>\n"
            f"      <description>{html.escape(raw_desc)}</description>\n"
            "    </item>"
        )

    rss_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
        "  <channel>\n"
        "    <title>0utKast Dispatch — Noticias y Creaciones</title>\n"
        f"    <link>{SITE_URL}/</link>\n"
        f'    <atom:link href="{SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />\n'
        "    <description>Canal dinámico de lanzamientos, mods, novelas gráficas, cortos 4K y cursos IA de 0utKast.</description>\n"
        "    <language>es-es</language>\n"
        + "\n".join(rss_items)
        + "\n  </channel>\n</rss>\n"
    )
    (ROOT / "feed.xml").write_text(rss_xml, encoding="utf-8")

    sitemap_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(url_entries)
        + "\n</urlset>\n"
    )
    (ROOT / "sitemap.xml").write_text(sitemap_xml, encoding="utf-8")


MOJIBAKE_RE = re.compile(r"(?:Ã[\x80-\xff]|Â[\x80-\xff]|â[\x80-\xbf]{2}|\ufffd)")


def assert_no_mojibake(path: pathlib.Path, text: str) -> None:
    """Fail fast if a source content file contains UTF-8 double-encoding (mojibake)."""
    m = MOJIBAKE_RE.search(text)
    if m:
        raise ValueError(
            f"UTF-8 mojibake detected in {path}: {m.group(0)!r} near {text[max(0, m.start()-20):m.end()+20]!r}"
        )


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    OUT_POSTS_DIR.mkdir(parents=True, exist_ok=True)
    OUT_HIGHLIGHTS_DIR.mkdir(parents=True, exist_ok=True)
    OUT_COMMUNITY_DIR.mkdir(parents=True, exist_ok=True)
    OUT_SHORTS_DIR.mkdir(parents=True, exist_ok=True)
    OUT_BOOKS_DIR.mkdir(parents=True, exist_ok=True)
    OUT_PARIS_GUIDES_DIR.mkdir(parents=True, exist_ok=True)
    OUT_GAMES_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DISPATCHES_DIR.mkdir(parents=True, exist_ok=True)

    css_v = _asset_hash(ROOT / "css" / "styles.css")
    js_v = _asset_hash(ROOT / "js" / "app.js")
    cfg_v = _asset_hash(ROOT / "js" / "community-config.js")
    comments_v = _asset_hash(ROOT / "js" / "comments.js")
    forum_v = _asset_hash(ROOT / "js" / "community.js")
    shorts_v = _asset_hash(ROOT / "js" / "shorts.js")
    books_v = _asset_hash(ROOT / "js" / "books.js")
    paris_guides_v = _asset_hash(ROOT / "js" / "paris-guides.js")
    games_v = _asset_hash(ROOT / "js" / "games.js")
    dispatches_v = _asset_hash(ROOT / "js" / "dispatches.js")
    webmcp_v = _asset_hash(ROOT / "js" / "webmcp.js")

    md_files = sorted(POSTS_DIR.glob("*.md"), reverse=True)
    for p in md_files:
        assert_no_mojibake(p, p.read_text(encoding="utf-8"))
    posts = [parse_post(p) for p in md_files]
    posts.sort(key=lambda x: (x["published_at"], x["slug"]), reverse=True)

    # Clean old generated HTML posts cleanly before writing
    for old_html in OUT_POSTS_DIR.glob("*.html"):
        old_html.unlink()

    for idx, p in enumerate(posts):
        prev_p = posts[idx - 1] if idx > 0 else None
        next_p = posts[idx + 1] if idx + 1 < len(posts) else None
        (OUT_POSTS_DIR / f"{p['slug']}.html").write_text(
            render_article_page(p, prev_p, next_p, css_v, cfg_v, comments_v, webmcp_v),
            encoding="utf-8",
        )

    hl_files = sorted(HIGHLIGHTS_DIR.glob("*.md"), reverse=True) if HIGHLIGHTS_DIR.is_dir() else []
    for h in hl_files:
        assert_no_mojibake(h, h.read_text(encoding="utf-8"))
    highlights = [parse_highlight(h) for h in hl_files]
    highlights.sort(key=lambda x: (x["published_at"], x["slug"]), reverse=True)

    for old_html in OUT_HIGHLIGHTS_DIR.glob("*.html"):
        old_html.unlink()

    for idx, h in enumerate(highlights):
        prev_h = highlights[idx - 1] if idx > 0 else None
        next_h = highlights[idx + 1] if idx + 1 < len(highlights) else None
        (OUT_HIGHLIGHTS_DIR / f"{h['slug']}.html").write_text(
            render_highlight_page(h, prev_h, next_h, css_v, cfg_v, comments_v, webmcp_v),
            encoding="utf-8",
        )

    (OUT_HIGHLIGHTS_DIR / "index.html").write_text(
        render_highlights_hub(highlights, css_v, webmcp_v),
        encoding="utf-8",
    )
    (OUT_COMMUNITY_DIR / "index.html").write_text(
        render_community_hub(css_v, cfg_v, forum_v, webmcp_v),
        encoding="utf-8",
    )
    (OUT_SHORTS_DIR / "index.html").write_text(
        render_shorts_hub(css_v, shorts_v, webmcp_v),
        encoding="utf-8",
    )
    (OUT_BOOKS_DIR / "index.html").write_text(
        render_books_hub(css_v, books_v, webmcp_v),
        encoding="utf-8",
    )
    (OUT_GAMES_DIR / "index.html").write_text(
        render_games_hub(css_v, games_v, webmcp_v),
        encoding="utf-8",
    )
    (OUT_DISPATCHES_DIR / "index.html").write_text(
        render_dispatches_hub(css_v, dispatches_v, webmcp_v),
        encoding="utf-8",
    )
    stamp_index_assets(css_v, js_v, webmcp_v)

    repos_cache = DATA_DIR / "repos_live.json"
    repos = fetch_github_repos(repos_cache)
    now_utc = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    shorts_payload = None
    if SHORTS_SRC.is_file():
        shorts_raw = SHORTS_SRC.read_text(encoding="utf-8")
        assert_no_mojibake(SHORTS_SRC, shorts_raw)
        shorts_payload = json.loads(shorts_raw)
        shorts_payload["updatedAt"] = now_utc
        (DATA_DIR / "shorts.json").write_text(
            json.dumps(shorts_payload, indent=2, ensure_ascii=False), encoding="utf-8"
        )

    books_payload = None
    paris_guides_public = False
    if BOOKS_SRC.is_file():
        books_raw = BOOKS_SRC.read_text(encoding="utf-8")
        assert_no_mojibake(BOOKS_SRC, books_raw)
        books_payload = json.loads(books_raw)
        paris_guides_public = bool((books_payload.get("parisWebGuides") or {}).get("public"))
        books_payload["updatedAt"] = now_utc
        (DATA_DIR / "books.json").write_text(
            json.dumps(books_payload, indent=2, ensure_ascii=False), encoding="utf-8"
        )

    (OUT_PARIS_GUIDES_DIR / "index.html").write_text(
        render_paris_guides_hub(css_v, paris_guides_v, webmcp_v, is_public=paris_guides_public),
        encoding="utf-8",
    )

    games_payload = None
    if GAMES_SRC.is_file():
        games_raw = GAMES_SRC.read_text(encoding="utf-8")
        assert_no_mojibake(GAMES_SRC, games_raw)
        games_payload = json.loads(games_raw)
        games_payload["updatedAt"] = now_utc
        (DATA_DIR / "games.json").write_text(
            json.dumps(games_payload, indent=2, ensure_ascii=False), encoding="utf-8"
        )

    repos_payload = {"updatedAt": now_utc, "count": len(repos), "repos": repos}
    repos_cache.write_text(json.dumps(repos_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    news_payload = {"updatedAt": now_utc, "count": len(posts), "posts": posts}
    (DATA_DIR / "news.json").write_text(json.dumps(news_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    highlights_payload = {"updatedAt": now_utc, "count": len(highlights), "highlights": highlights}
    (DATA_DIR / "highlights.json").write_text(
        json.dumps(highlights_payload, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    write_llms_txt(posts, highlights, shorts_payload, books_payload, games_payload, repos, now_utc)
    write_rss_and_sitemap(posts, highlights, include_paris_guides=paris_guides_public)
    print(
        f"[BUILD OK] {len(posts)} posts HTML + {len(highlights)} highlights HTML + "
        f"dispatches/index.html + llms.txt + data/news.json + data/highlights.json + "
        f"{len(repos)} live repos + feed.xml + sitemap.xml"
    )


if __name__ == "__main__":
    main()
