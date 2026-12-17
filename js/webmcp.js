(() => {
  const SITE_ORIGIN = "https://videotutoriales.com";
  const COMICS_CATALOG_URL = `${SITE_ORIGIN}/comics/data/catalog.json`;
  const scriptEl = typeof document !== "undefined" ? document.currentScript : null;
  const dataBase = (scriptEl && scriptEl.dataset && typeof scriptEl.dataset.base === "string")
    ? scriptEl.dataset.base
    : "";

  const cache = Object.create(null);

  function absUrl(rel) {
    const raw = String(rel || "").trim();
    if (!raw) return "";
    if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
    const cleaned = raw.replace(/^(\.\.\/)+/, "").replace(/^\/+/, "");
    return `${SITE_ORIGIN}/${cleaned}`;
  }

  function decodeEntities(str) {
    return str
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&#x27;/gi, "'")
      .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
  }

  function stripHtml(htmlStr) {
    const raw = String(htmlStr || "");
    if (!raw) return "";
    const normalized = raw
      .replace(/<\/(p|h[1-6]|li|blockquote|div)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "- ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "");
    return decodeEntities(normalized)
      .replace(/\r\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  async function fetchJson(url) {
    if (Object.prototype.hasOwnProperty.call(cache, url)) {
      return cache[url];
    }
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    const parsed = await res.json();
    cache[url] = parsed;
    return parsed;
  }

  function normalizeLang(lang) {
    return lang === "en" ? "en" : "es";
  }

  function mcpText(payload) {
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(payload, null, 2),
        },
      ],
    };
  }

  async function loadUnifiedDispatches() {
    const [newsRes, highlightsRes] = await Promise.all([
      fetchJson(`${dataBase}data/news.json`),
      fetchJson(`${dataBase}data/highlights.json`).catch(() => ({ highlights: [] })),
    ]);
    const own = (newsRes.posts || []).map((p) => ({ ...p, isHighlight: false }));
    const curated = (highlightsRes.highlights || []).map((h) => ({
      ...h,
      isHighlight: true,
      category: "destacadas",
    }));
    return own.concat(curated).sort((a, b) => {
      const ta = a.published_at || `${a.date}T00:00:00Z`;
      const tb = b.published_at || `${b.date}T00:00:00Z`;
      if (ta !== tb) return ta < tb ? 1 : -1;
      return a.slug < b.slug ? 1 : -1;
    });
  }

  const READ_ONLY_ANNOTATIONS = {
    readOnlyHint: true,
    idempotentHint: true,
    openWorldHint: false,
  };

  const tools = [
    {
      name: "search_dispatches",
      description:
        "Search and filter 0utKast Dispatch news posts and curated highlights (sorted newest-first) in Spanish or English.",
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Optional free-text search query matching titles, summaries, tags, or sources.",
          },
          category: {
            type: "string",
            enum: ["all", "mods", "comics", "cortos", "juegos", "libros", "ia-cursos", "herramientas", "destacadas"],
            description: "Category filter (default: 'all').",
          },
          lang: {
            type: "string",
            enum: ["es", "en"],
            description: "Response language ('es' or 'en', default: 'es').",
          },
          page: {
            type: "integer",
            minimum: 1,
            description: "1-based page number (default: 1).",
          },
          perPage: {
            type: "integer",
            minimum: 1,
            maximum: 25,
            description: "Items per page between 1 and 25 (default: 10).",
          },
        },
      },
      annotations: READ_ONLY_ANNOTATIONS,
      async execute(args = {}) {
        const lang = normalizeLang(args.lang);
        const cat = String(args.category || "all");
        const q = String(args.query || "").trim().toLowerCase();
        const perPageRaw = Number(args.perPage);
        const perPage = Number.isFinite(perPageRaw)
          ? Math.max(1, Math.min(25, Math.floor(perPageRaw)))
          : 10;

        const allItems = await loadUnifiedDispatches();
        const filtered = allItems.filter((item) => {
          if (cat === "destacadas" && !item.isHighlight) return false;
          if (cat !== "all" && cat !== "destacadas" && (item.isHighlight || item.category !== cat)) {
            return false;
          }
          if (!q) return true;
          const m = item[lang] || {};
          const hay = `${m.title || ""} ${m.summary || ""} ${m.note || ""} ${item.source || ""} ${(m.tags || []).join(" ")}`.toLowerCase();
          return hay.includes(q);
        });

        const total = filtered.length;
        const totalPages = Math.max(1, Math.ceil(total / perPage));
        const pageRaw = Number(args.page);
        const page = Number.isFinite(pageRaw)
          ? Math.max(1, Math.min(totalPages, Math.floor(pageRaw)))
          : 1;
        const start = (page - 1) * perPage;

        const items = filtered.slice(start, start + perPage).map((item) => {
          const m = item[lang] || {};
          return {
            slug: item.slug,
            date: item.date,
            publishedAt: item.published_at || `${item.date}T00:00:00Z`,
            kind: item.isHighlight ? "highlight" : "dispatch",
            category: item.category,
            categoryLabel: item.isHighlight
              ? (item.topicLabel && item.topicLabel[lang]) || "Highlight"
              : (item.categoryLabel && item.categoryLabel[lang]) || item.category,
            source: item.source || "0utKast Dispatch",
            title: m.title || "",
            summary: m.summary || "",
            note: m.note || null,
            tags: m.tags || [],
            url: absUrl(item.url),
            sourceUrl: item.source_url || null,
            links: (item.links || []).map((lk) => ({
              label: lang === "en" ? lk.label_en : lk.label_es,
              url: absUrl(lang === "en" && lk.url_en ? lk.url_en : lk.url),
            })),
          };
        });

        return mcpText({ total, page, totalPages, perPage, lang, items });
      },
    },
    {
      name: "get_dispatch",
      description:
        "Retrieve full metadata, official links, YouTube video links, and plain-text article body for a dispatch or highlight by slug.",
      inputSchema: {
        type: "object",
        properties: {
          slug: {
            type: "string",
            description: "Exact slug of the dispatch or curated highlight.",
          },
          lang: {
            type: "string",
            enum: ["es", "en"],
            description: "Language edition ('es' or 'en', default: 'es').",
          },
        },
        required: ["slug"],
      },
      annotations: READ_ONLY_ANNOTATIONS,
      async execute(args = {}) {
        const slug = String(args.slug || "").trim();
        const lang = normalizeLang(args.lang);
        if (!slug) {
          return mcpText({ error: "Missing required parameter: slug" });
        }

        const allItems = await loadUnifiedDispatches();
        const item = allItems.find((entry) => entry.slug === slug);
        if (!item) {
          return mcpText({
            error: `Dispatch not found for slug '${slug}'`,
            availableSlugs: allItems.slice(0, 10).map((e) => e.slug),
          });
        }

        const m = item[lang] || {};
        const bodyHtml = lang === "en" ? item.body_en_html : item.body_es_html;
        const youtube = {};
        if (item.youtube_es) youtube.es = `https://youtu.be/${item.youtube_es}`;
        if (item.youtube_en) youtube.en = `https://youtu.be/${item.youtube_en}`;
        if (item.youtube_trailer) youtube.trailer = `https://youtu.be/${item.youtube_trailer}`;

        return mcpText({
          slug: item.slug,
          lang,
          kind: item.isHighlight ? "highlight" : "dispatch",
          date: item.date,
          publishedAt: item.published_at || `${item.date}T00:00:00Z`,
          category: item.category,
          categoryLabel: item.isHighlight
            ? (item.topicLabel && item.topicLabel[lang]) || item.topic
            : (item.categoryLabel && item.categoryLabel[lang]) || item.category,
          source: item.source || "0utKast Dispatch",
          sourceUrl: item.source_url || null,
          url: absUrl(item.url),
          image: absUrl(item.image),
          title: m.title || "",
          summary: m.summary || "",
          curatorNote: m.note || null,
          tags: m.tags || [],
          youtube,
          links: (item.links || []).map((lk) => ({
            label: lang === "en" ? lk.label_en : lk.label_es,
            url: absUrl(lang === "en" && lk.url_en ? lk.url_en : lk.url),
          })),
          bodyText: stripHtml(bodyHtml),
        });
      },
    },
    {
      name: "list_4k_shorts",
      description:
        "List all 4K UHD animated short films (ES & EN) from Sala de Cortos 4K, with durations, YouTube links, 4K Cinema deep links, companion comics, Nexus Mods, and GitHub URLs.",
      inputSchema: {
        type: "object",
        properties: {
          universe: {
            type: "string",
            description: "Optional universe substring filter (e.g., 'Fallout 4', 'Starfield', 'Cyberpunk 2077').",
          },
          lang: {
            type: "string",
            enum: ["es", "en"],
            description: "Language edition ('es' or 'en', default: 'es').",
          },
        },
      },
      annotations: READ_ONLY_ANNOTATIONS,
      async execute(args = {}) {
        const lang = normalizeLang(args.lang);
        const uni = String(args.universe || "").trim().toLowerCase();
        const data = await fetchJson(`${dataBase}data/shorts.json`);
        const list = (data.shorts || []).filter((s) => !uni || String(s.universe || "").toLowerCase().includes(uni));

        return mcpText({
          portalUrl: data.portalUrl || `${SITE_ORIGIN}/shorts/`,
          lang,
          count: list.length,
          shorts: list.map((s) => {
            const ed = s[lang] || {};
            return {
              slug: s.slug,
              issueNumber: s.issueNumber,
              date: s.date,
              featured: Boolean(s.featured),
              universe: s.universe,
              resolution: s.resolution,
              title: ed.title || "",
              subtitle: ed.subtitle || "",
              synopsis: ed.synopsis || "",
              duration: ed.duration || "",
              tags: ed.tags || [],
              watchCinemaUrl: `${SITE_ORIGIN}/shorts/#watch/${s.slug}/${lang}`,
              youtubeUrl: ed.youtubeId ? `https://youtu.be/${ed.youtubeId}` : null,
              trailerUrl: s.trailer && s.trailer.youtubeId ? `https://youtu.be/${s.trailer.youtubeId}` : null,
              trailerDuration: s.trailer ? s.trailer.duration : null,
              comicUrl: lang === "en" ? s.links && s.links.comicEn : s.links && s.links.comicEs,
              dispatchUrl: s.links && s.links.post ? absUrl(s.links.post) : null,
              nexusUrl: (s.links && s.links.nexus) || null,
              githubUrl: (s.links && s.links.github) || null,
            };
          }),
        });
      },
    },
    {
      name: "list_comics",
      description:
        "List all free bilingual digital graphic novels on 0utKast Comics with online reader URLs, PDF/CBZ download links, and companion mod/short links.",
      inputSchema: {
        type: "object",
        properties: {
          universe: {
            type: "string",
            enum: ["all", "fallout4", "starfield", "cyberpunk2077"],
            description: "Optional universe filter (default: 'all').",
          },
          lang: {
            type: "string",
            enum: ["es", "en"],
            description: "Language edition ('es' or 'en', default: 'es').",
          },
        },
      },
      annotations: READ_ONLY_ANNOTATIONS,
      async execute(args = {}) {
        const lang = normalizeLang(args.lang);
        const uni = String(args.universe || "all").toLowerCase();
        const data = await fetchJson(COMICS_CATALOG_URL);
        const list = (data.comics || []).filter((c) => uni === "all" || c.universe === uni);

        return mcpText({
          portalUrl: data.portalUrl || `${SITE_ORIGIN}/comics/`,
          lang,
          count: list.length,
          comics: list.map((c) => {
            const m = c[lang] || {};
            const dl = (c.downloads && c.downloads[lang]) || {};
            const lk = c.links || {};
            return {
              slug: c.slug,
              issueNumber: c.issueNumber,
              featured: Boolean(c.featured),
              universe: c.universe,
              year: c.year,
              pagesCount: c.pagesCount,
              title: m.title || "",
              subtitle: m.subtitle || "",
              tagline: m.tagline || "",
              synopsis: m.synopsis || "",
              tags: m.tags || [],
              readOnlineUrl: `${SITE_ORIGIN}/comics/#read/${c.slug}/${lang}/1`,
              coverUrl: c.covers && c.covers[lang] ? `${SITE_ORIGIN}/comics/${c.covers[lang]}` : null,
              pdfUrl: dl.pdfUrl || null,
              pdfSizeMb: dl.pdfSizeMb || null,
              cbzUrl: dl.cbzUrl || null,
              cbzSizeMb: dl.cbzSizeMb || null,
              nexusUrl: lk.nexus || null,
              githubUrl: lk.github || null,
              youtubeShortUrl: lang === "en" ? lk.youtubeShortEn || null : lk.youtubeShortEs || null,
              youtubeTrailerUrl: lk.youtubeTrailer || null,
            };
          }),
        });
      },
    },
    {
      name: "list_books_and_games",
      description:
        "Retrieve the Paris Illustrated Books catalog (ES/FR/EN on Amazon Kindle) and/or playable WebGPU Unreal Engine browser games from La Central.",
      inputSchema: {
        type: "object",
        properties: {
          section: {
            type: "string",
            enum: ["all", "books", "games"],
            description: "Which catalog section to return (default: 'all').",
          },
          lang: {
            type: "string",
            enum: ["es", "en"],
            description: "Primary display language ('es' or 'en', default: 'es').",
          },
        },
      },
      annotations: READ_ONLY_ANNOTATIONS,
      async execute(args = {}) {
        const section = String(args.section || "all");
        const lang = normalizeLang(args.lang);
        const result = { lang };

        if (section === "all" || section === "books") {
          const booksData = await fetchJson(`${dataBase}data/books.json`);
          result.books = {
            portalUrl: booksData.portalUrl || `${SITE_ORIGIN}/books/`,
            author: booksData.authorFullName || booksData.author,
            authorUrl: booksData.authorUrl || null,
            series: booksData.series || {},
            volumes: (booksData.books || []).map((b) => ({
              slug: b.slug,
              volumeNumber: b.volumeNumber,
              date: b.date,
              arrondissement: b.arrondissement,
              kdpSelect: Boolean(b.kdpSelect),
              editions: {
                es: b.es ? { title: b.es.title, asin: b.es.asin, amazonUrl: b.es.amazonUrl } : null,
                fr: b.fr ? { title: b.fr.title, asin: b.fr.asin, amazonUrl: b.fr.amazonUrl } : null,
                en: b.en ? { title: b.en.title, asin: b.en.asin, amazonUrl: b.en.amazonUrl } : null,
              },
            })),
          };
        }

        if (section === "all" || section === "games") {
          const gamesData = await fetchJson(`${dataBase}data/games.json`);
          result.games = {
            portalUrl: gamesData.portalUrl || `${SITE_ORIGIN}/games/`,
            games: (gamesData.games || []).map((g) => {
              const gm = g[lang] || {};
              return {
                slug: g.slug,
                date: g.date,
                status: g.status,
                engine: g.engine,
                runtime: g.runtime,
                downloadSize: g.downloadSize,
                title: gm.title || "",
                subtitle: gm.subtitle || "",
                summary: gm.summary || "",
                genre: gm.genre || "",
                controls: gm.controls || "",
                requirements: gm.requirements || "",
                playUrl: g.playUrl || null,
                dispatchUrl: g.dispatchUrl ? absUrl(g.dispatchUrl) : null,
              };
            }),
          };
        }

        return mcpText(result);
      },
    },
    {
      name: "list_github_repos",
      description:
        "Search or list 0utKast's live public GitHub repositories cached in data/repos_live.json, sorted by most recently pushed.",
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Optional filter matching repository name, description, language, or topics.",
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: 30,
            description: "Maximum number of repositories to return between 1 and 30 (default: 12).",
          },
        },
      },
      annotations: READ_ONLY_ANNOTATIONS,
      async execute(args = {}) {
        const q = String(args.query || "").trim().toLowerCase();
        const limitRaw = Number(args.limit);
        const limit = Number.isFinite(limitRaw)
          ? Math.max(1, Math.min(30, Math.floor(limitRaw)))
          : 12;

        const data = await fetchJson(`${dataBase}data/repos_live.json`);
        const filtered = (data.repos || []).filter((r) => {
          if (!q) return true;
          const hay = `${r.name || ""} ${r.description || ""} ${r.language || ""} ${(r.topics || []).join(" ")}`.toLowerCase();
          return hay.includes(q);
        });

        return mcpText({
          updatedAt: data.updatedAt || null,
          totalMatched: filtered.length,
          repos: filtered.slice(0, limit),
        });
      },
    },
  ];

  const docMc = typeof document !== "undefined" && document.modelContext ? document.modelContext : null;
  const navMc = typeof navigator !== "undefined" && navigator.modelContext ? navigator.modelContext : null;
  const mc = docMc || navMc || null;
  const providerName = docMc ? "document.modelContext" : (navMc ? "navigator.modelContext" : null);

  const diag = {
    version: "1.0.0",
    spec: "W3C WebMCP (document.modelContext)",
    active: false,
    provider: providerName,
    llmsTxt: `${SITE_ORIGIN}/llms.txt`,
    registeredTools: [],
    toolSchemas: tools.map(({ name, description, inputSchema, annotations }) => ({
      name,
      description,
      inputSchema,
      annotations,
    })),
  };

  if (typeof window !== "undefined") {
    window.__OUTKAST_WEBMCP__ = diag;
  }

  if (!mc || typeof mc.registerTool !== "function") {
    return;
  }

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  if (controller && typeof window !== "undefined") {
    window.addEventListener("pagehide", () => controller.abort(), { once: true });
  }

  for (const tool of tools) {
    try {
      if (controller) {
        try {
          mc.registerTool(tool, { signal: controller.signal });
        } catch (_) {
          mc.registerTool(tool);
        }
      } else {
        mc.registerTool(tool);
      }
      diag.registeredTools.push(tool.name);
    } catch (_) {
      /* ignore individual registration incompatibilities in experimental previews */
    }
  }
  diag.active = diag.registeredTools.length > 0;
})();
