# -*- coding: utf-8 -*-
"""
build_site.py — Static Newsroom Builder for 0utKast Dispatch (0utkast.github.io)
==============================================================================
Reads all Markdown posts in content/posts/*.md, fetches live public GitHub repos
for user '0utKast' (falling back to cached data/repos_live.json offline), and builds:
  - data/news.json
  - data/repos_live.json
  - posts/<slug>.html (bilingual SEO article pages with embedded YouTube player)
  - feed.xml (RSS 2.0)
  - sitemap.xml
Uses 100% Python standard library so GitHub Actions needs zero pip installs.
"""

from __future__ import annotations

import email.utils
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
DATA_DIR = ROOT / "data"

SITE_URL = "https://0utkast.github.io"
GITHUB_USER = "0utKast"

CATEGORY_LABELS = {
    "mods": {"es": "Mods", "en": "Mods"},
    "comics": {"es": "Cómics", "en": "Comics"},
    "cortos": {"es": "Cortos 4K", "en": "4K Shorts"},
    "ia-cursos": {"es": "IA & Cursos", "en": "AI & Courses"},
    "herramientas": {"es": "Otros Juegos", "en": "Other Games"},
}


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
        # Links [text](url)
        s = re.sub(
            r"\[([^\]]+)\]\((https?://[^)]+)\)",
            r'<a href="\2" target="_blank" rel="noopener noreferrer">\1</a>',
            s,
        )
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


def parse_post(path: pathlib.Path) -> dict:
    raw = path.read_text(encoding="utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", raw, re.DOTALL)
    if not m:
        raise ValueError(f"Invalid post frontmatter in {path}")
    meta = json.loads(m.group(1))
    body = m.group(2)

    es_match = re.search(r"<!--\s*ES\s*-->(.*?)(?=<!--\s*EN\s*-->|$)", body, re.DOTALL)
    en_match = re.search(r"<!--\s*EN\s*-->(.*?)$", body, re.DOTALL)
    body_es_md = es_match.group(1).strip() if es_match else body.strip()
    body_en_md = en_match.group(1).strip() if en_match else body_es_md

    slug = meta["slug"]
    meta["url"] = f"posts/{slug}.html"
    meta["body_es_html"] = md_to_html(body_es_md)
    meta["body_en_html"] = md_to_html(body_en_md)
    meta["categoryLabel"] = CATEGORY_LABELS.get(meta["category"], {"es": meta["category"], "en": meta["category"]})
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


def render_article_page(post: dict, prev_post: dict | None, next_post: dict | None) -> str:
    slug = post["slug"]
    title_es = html.escape(post["es"]["title"])
    title_en = html.escape(post["en"]["title"])
    sum_es = html.escape(post["es"]["summary"])
    sum_en = html.escape(post["en"]["summary"])
    cat_es = html.escape(post["categoryLabel"]["es"])
    cat_en = html.escape(post["categoryLabel"]["en"])
    img_rel = f"../{post['image']}"
    og_img = f"{SITE_URL}/{post['image']}"

    links_es_html = []
    links_en_html = []
    for lk in post.get("links", []):
        cls = "btn btn-primary" if lk.get("primary") else "btn btn-secondary"
        u_es = html.escape(lk["url"])
        u_en = html.escape(lk.get("url_en") or lk["url"])
        l_es = html.escape(lk["label_es"])
        l_en = html.escape(lk["label_en"])
        links_es_html.append(f'<a class="{cls}" href="{u_es}" target="_blank" rel="noopener noreferrer">{l_es} ↗</a>')
        links_en_html.append(f'<a class="{cls}" href="{u_en}" target="_blank" rel="noopener noreferrer">{l_en} ↗</a>')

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
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700;6..72,800&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../css/styles.css" />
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
        <a href="https://0utkast.github.io/comics/" target="_blank" rel="noopener noreferrer" class="nav-link" data-es="Cómics" data-en="Comics">Cómics</a>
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
        <span class="cat-badge lang-es">{cat_es}</span>
        <span class="cat-badge lang-en" hidden>{cat_en}</span>
        <time datetime="{post['date']}">{post['date']}</time>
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
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <p>0utKast Dispatch · <a href="../index.html">0utkast.github.io</a> · <a href="../feed.xml">RSS</a> · <a href="https://0utkast.github.io/comics/">0utKast Comics</a></p>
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
</body>
</html>
"""


def write_rss_and_sitemap(posts: list[dict]) -> None:
    rss_items = []
    url_entries = [
        f"  <url><loc>{SITE_URL}/</loc><priority>1.0</priority></url>"
    ]
    for p in posts:
        dt = datetime.strptime(p["date"], "%Y-%m-%d").replace(tzinfo=timezone.utc)
        pub_date = email.utils.format_datetime(dt)
        link = f"{SITE_URL}/{p['url']}"
        title = html.escape(p["es"]["title"])
        desc = html.escape(p["es"]["summary"])
        rss_items.append(
            "    <item>\n"
            f"      <title>{title}</title>\n"
            f"      <link>{link}</link>\n"
            f"      <guid>{link}</guid>\n"
            f"      <pubDate>{pub_date}</pubDate>\n"
            f"      <description>{desc}</description>\n"
            "    </item>"
        )
        url_entries.append(
            f"  <url><loc>{link}</loc><lastmod>{p['date']}</lastmod><priority>0.8</priority></url>"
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


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    OUT_POSTS_DIR.mkdir(parents=True, exist_ok=True)

    md_files = sorted(POSTS_DIR.glob("*.md"), reverse=True)
    posts = [parse_post(p) for p in md_files]
    posts.sort(key=lambda x: (x["date"], x.get("featured", False), x["slug"]), reverse=True)

    # Clean old generated HTML posts cleanly before writing
    for old_html in OUT_POSTS_DIR.glob("*.html"):
        old_html.unlink()

    for idx, p in enumerate(posts):
        prev_p = posts[idx - 1] if idx > 0 else None
        next_p = posts[idx + 1] if idx + 1 < len(posts) else None
        (OUT_POSTS_DIR / f"{p['slug']}.html").write_text(
            render_article_page(p, prev_p, next_p),
            encoding="utf-8",
        )

    repos_cache = DATA_DIR / "repos_live.json"
    repos = fetch_github_repos(repos_cache)
    now_utc = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    repos_payload = {"updatedAt": now_utc, "count": len(repos), "repos": repos}
    repos_cache.write_text(json.dumps(repos_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    news_payload = {"updatedAt": now_utc, "count": len(posts), "posts": posts}
    (DATA_DIR / "news.json").write_text(json.dumps(news_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    write_rss_and_sitemap(posts)
    print(f"[BUILD OK] {len(posts)} posts HTML + data/news.json + {len(repos)} live repos + feed.xml + sitemap.xml")


if __name__ == "__main__":
    main()
