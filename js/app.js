(() => {
  const I18N = {
    es: {
      skipToNews: "Ir a noticias",
      navFront: "Portada",
      navNews: "Noticias",
      navHighlights: "Destacadas",
      navShorts: "Cortos 4K",
      navGames: "Juegos",
      navBooks: "Libros",
      navArchive: "Archivo",
      navCommunity: "Comunidad",
      navRadar: "Radar GitHub",
      navComics: "Cómics",
      searchPlaceholder: "Buscar...",
      latestLabel: "ÚLTIMA HORA",
      readFull: "Leer noticia",
      wireHeading: "Últimos Despachos",
      wireViewMore: "Ver todos los despachos",
      newsKicker: "HEMEROTECA DE CREACIONES",
      newsTitle: "Todas las Noticias y Lanzamientos",
      catAll: "Todas",
      catMods: "Mods",
      catComics: "Cómics",
      catShorts: "Cortos 4K",
      catJuegos: "Juegos",
      catBooks: "Libros",
      catAi: "IA & Cursos",
      catOther: "Herramientas",
      catHighlights: "Destacadas",
      openHighlightsHub: "Abrir subportal de Destacadas →",
      openShortsHub: "Sala de Cortos 4K →",
      openGamesHub: "Sección de Juegos →",
      openBooksHub: "Catálogo de Libros →",
      openDispatchesHub: "Lista completa de despachos →",
      highlightBadgePrefix: "Destacada",
      readSummary: "Leer resumen",
      openSource: "Fuente",
      curatorNoteLbl: "Nota de 0utKast",
      radarKicker: "SINCRONIZACIÓN AUTOMÁTICA · GITHUB ACTIONS",
      radarTitle: "Radar en Vivo de Repositorios (0utKast)",
      updatedLbl: "Actualizado",
      noResults: "No hay resultados para ese filtro.",
      footerArchive: "Web anterior archivada",
      footerDesc: "0utKast Dispatch · Centro dinámico de noticias, mods, novelas gráficas, cortos 4K y cursos abiertos.",
    },
    en: {
      skipToNews: "Skip to news",
      navFront: "Front Page",
      navNews: "News",
      navHighlights: "Highlights",
      navShorts: "4K Shorts",
      navGames: "Games",
      navBooks: "Books",
      navArchive: "Archive",
      navCommunity: "Community",
      navRadar: "GitHub Radar",
      navComics: "Comics",
      searchPlaceholder: "Search...",
      latestLabel: "LATEST",
      readFull: "Read dispatch",
      wireHeading: "Latest Wire",
      wireViewMore: "View all dispatches",
      newsKicker: "CREATIONS ARCHIVE",
      newsTitle: "All News & Releases",
      catAll: "All",
      catMods: "Mods",
      catComics: "Comics",
      catShorts: "4K Shorts",
      catJuegos: "Games",
      catBooks: "Books",
      catAi: "AI & Courses",
      catOther: "Tools",
      catHighlights: "Highlights",
      openHighlightsHub: "Open Highlights Subportal →",
      openShortsHub: "4K Shorts Theater →",
      openGamesHub: "Games Section →",
      openBooksHub: "Books Catalog →",
      openDispatchesHub: "Full Dispatches List →",
      highlightBadgePrefix: "Highlight",
      readSummary: "Read summary",
      openSource: "Source",
      curatorNoteLbl: "0utKast's Note",
      radarKicker: "AUTO-SYNCED · GITHUB ACTIONS",
      radarTitle: "Live GitHub Repository Radar (0utKast)",
      updatedLbl: "Updated",
      noResults: "No dispatches match this filter.",
      footerArchive: "Archived legacy site",
      footerDesc: "0utKast Dispatch · Dynamic newsroom for mods, graphic novels, 4K animated shorts, and open-source courses.",
    }
  };

  const WIRE_LIMIT = 15;

  const state = {
    news: [],
    highlights: [],
    repos: [],
    updatedAt: "",
    lang: "es",
    theme: "dark",
    cat: "all",
    query: "",
  };

  const $ = (id) => document.getElementById(id);

  function escHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function t(k) {
    return (I18N[state.lang] && I18N[state.lang][k]) || k;
  }

  const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function formatDisplayDate(isoStr, lang = state.lang) {
    const raw = String(isoStr || "").trim();
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return raw;
    const yyyy = m[1];
    const mm = Number(m[2]);
    const dd = Number(m[3]);
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return raw;
    if (lang === "en") return `${EN_MONTHS[mm - 1]} ${dd}, ${yyyy}`;
    return `${String(dd).padStart(2, "0")}/${String(mm).padStart(2, "0")}/${yyyy}`;
  }

  function applyTheme(th) {
    state.theme = th === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = state.theme;
    localStorage.setItem("outkast_theme", state.theme);
  }

  function applyLang(lg) {
    state.lang = lg === "en" ? "en" : "es";
    document.documentElement.lang = state.lang;
    localStorage.setItem("outkast_lang", state.lang);
    const dict = I18N[state.lang] || {};
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key && Object.prototype.hasOwnProperty.call(dict, key)) {
        el.textContent = dict[key];
      }
    });
    $("searchInput").placeholder = t("searchPlaceholder");
    document.querySelectorAll(".lang-btn").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.lang === state.lang ? "true" : "false");
    });
  }

  function getUnifiedFeed() {
    const own = state.news.map((p) => ({ ...p, isHighlight: false }));
    const curated = state.highlights.map((h) => ({ ...h, isHighlight: true, category: "destacadas" }));
    return own.concat(curated).sort((a, b) => {
      const ta = a.published_at || `${a.date}T00:00:00Z`;
      const tb = b.published_at || `${b.date}T00:00:00Z`;
      if (ta !== tb) return ta < tb ? 1 : -1;
      return a.slug < b.slug ? 1 : -1;
    });
  }

  function renderFrontPage() {
    if (!state.news.length) return;
    const unified = getUnifiedFeed();
    const latestItem = unified[0] || state.news[0];
    $("tickerLink").href = latestItem.url;
    $("tickerLink").textContent = latestItem[state.lang].title;
    $("tickerDate").textContent = formatDisplayDate(latestItem.date);

    const lead = state.news.find((p) => p.featured) || state.news[0];
    const m = lead[state.lang];
    const cat = lead.categoryLabel[state.lang];

    const ctas = (lead.links || []).slice(0, 3).map((lk) => {
      const lbl = state.lang === "es" ? lk.label_es : lk.label_en;
      const url = (state.lang === "en" && lk.url_en) ? lk.url_en : lk.url;
      const extAttrs = (url.startsWith("https://videotutoriales.com/") || url.startsWith("https://0utkast.github.io/")) ? "" : ' target="_blank" rel="noopener noreferrer"';
      return `<a class="btn btn-secondary" href="${url}"${extAttrs}>${lbl} ↗</a>`;
    }).join("");

    $("leadStory").innerHTML = `
      <article class="lead-card">
        <a class="lead-img-wrap" href="${lead.url}">
          <img src="${lead.image}" alt="${m.title}" width="1280" height="720" />
        </a>
        <div class="lead-body">
          <div class="post-meta-row">
            <span class="cat-badge cat-${escHtml(lead.category)}">${cat}</span>
            <time datetime="${lead.date}">${formatDisplayDate(lead.date)}</time>
          </div>
          <h1 class="lead-title"><a href="${lead.url}">${m.title}</a></h1>
          <p class="lead-summary">${m.summary}</p>
          <div class="cta-row">
            <a class="btn btn-primary" href="${lead.url}">${t("readFull")}</a>
            ${ctas}
          </div>
        </div>
      </article>
    `;

    const wireItems = unified.slice(0, WIRE_LIMIT);
    const wireListEl = $("wireList");
    wireListEl.setAttribute("aria-label", t("wireHeading"));
    wireListEl.innerHTML = wireItems.map((item) => {
      const metaLabel = item.isHighlight
        ? `${t("highlightBadgePrefix").toUpperCase()} · ${escHtml(item.source).toUpperCase()}`
        : escHtml(item.categoryLabel[state.lang]).toUpperCase();
      const metaCls = item.isHighlight
        ? "wire-item-meta is-highlight"
        : `wire-item-meta cat-${escHtml(item.category)}`;
      return `
        <a class="wire-item" href="${escHtml(item.url)}">
          <div class="${metaCls}">
            <span>${metaLabel}</span>
            <span class="wire-item-date">${escHtml(formatDisplayDate(item.date))}</span>
          </div>
          <span class="wire-item-title">${escHtml(item[state.lang].title)}</span>
        </a>
      `;
    }).join("");

    const wireCountEl = $("wireCount");
    if (wireCountEl) {
      wireCountEl.textContent = unified.length > wireItems.length
        ? `${wireItems.length} / ${unified.length}`
        : String(unified.length);
    }
    const wireMoreTotalEl = $("wireMoreTotal");
    if (wireMoreTotalEl) {
      wireMoreTotalEl.textContent = `(${unified.length})`;
    }
  }

  function renderNewsGrid() {
    const q = state.query.trim().toLowerCase();
    const filtered = getUnifiedFeed().filter((item) => {
      if (state.cat === "destacadas" && !item.isHighlight) return false;
      if (state.cat !== "all" && state.cat !== "destacadas" && (item.isHighlight || item.category !== state.cat)) return false;
      if (!q) return true;
      const m = item[state.lang] || {};
      const hay = `${m.title || ""} ${m.summary || ""} ${m.note || ""} ${item.source || ""} ${(m.tags || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      $("newsGrid").innerHTML = `<p style="color:var(--text-dim)">${t("noResults")}</p>`;
      return;
    }

    const noteSvg = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path></svg>';

    $("newsGrid").innerHTML = filtered.map((item) => {
      const m = item[state.lang];
      const tagsHtml = (m.tags || []).slice(0, 3).map((tg) => `<span class="tag">${escHtml(tg)}</span>`).join("");

      if (item.isHighlight) {
        const imgHtml = item.image
          ? `<a class="news-card-img" href="${escHtml(item.url)}"><img src="${escHtml(item.image)}" alt="${escHtml(m.title)}" loading="lazy" width="1280" height="720" /></a>`
          : "";
        const noteHtml = m.note
          ? `<div class="curator-note compact"><span class="curator-note-label">${noteSvg} ${escHtml(t("curatorNoteLbl"))}</span><p>${escHtml(m.note)}</p></div>`
          : "";
        return `
          <article class="news-card is-highlight-card">
            ${imgHtml}
            <div class="news-card-body">
              <div>
                <div class="post-meta-row">
                  <span class="source-badge">${escHtml(t("highlightBadgePrefix"))} · ${escHtml(item.source)}</span>
                  <time datetime="${escHtml(item.date)}">${escHtml(formatDisplayDate(item.date))}</time>
                </div>
                <h3 class="news-card-title"><a href="${escHtml(item.url)}">${escHtml(m.title)}</a></h3>
                <p class="news-card-sum">${escHtml(m.summary)}</p>
                ${noteHtml}
                <div class="tag-row">${tagsHtml}</div>
              </div>
              <div class="card-links">
                <a href="${escHtml(item.url)}">${escHtml(t("readSummary"))} →</a>
                <a href="${escHtml(item.source_url)}" target="_blank" rel="noopener noreferrer">${escHtml(t("openSource"))}: ${escHtml(item.source)} ↗</a>
              </div>
            </div>
          </article>
        `;
      }

      const firstExt = (item.links || [])[0];
      const extUrl = firstExt ? ((state.lang === "en" && firstExt.url_en) ? firstExt.url_en : firstExt.url) : null;
      const extLbl = firstExt ? (state.lang === "es" ? firstExt.label_es : firstExt.label_en) : "";
      const extAttrs = extUrl && (extUrl.startsWith("https://videotutoriales.com/") || extUrl.startsWith("https://0utkast.github.io/")) ? "" : ' target="_blank" rel="noopener noreferrer"';

      return `
        <article class="news-card">
          <a class="news-card-img" href="${escHtml(item.url)}">
            <img src="${escHtml(item.image)}" alt="${escHtml(m.title)}" loading="lazy" width="1280" height="720" />
          </a>
          <div class="news-card-body">
            <div>
              <div class="post-meta-row">
                <span class="cat-badge cat-${escHtml(item.category)}">${escHtml(item.categoryLabel[state.lang])}</span>
                <time datetime="${escHtml(item.date)}">${escHtml(formatDisplayDate(item.date))}</time>
              </div>
              <h3 class="news-card-title"><a href="${escHtml(item.url)}">${escHtml(m.title)}</a></h3>
              <p class="news-card-sum">${escHtml(m.summary)}</p>
              <div class="tag-row">${tagsHtml}</div>
            </div>
            <div class="card-links">
              <a href="${escHtml(item.url)}">${escHtml(t("readFull"))} →</a>
              ${extUrl ? `<a href="${escHtml(extUrl)}"${extAttrs}>${escHtml(extLbl)} ↗</a>` : ""}
            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  function renderRadar() {
    const q = state.query.trim().toLowerCase();
    const list = state.repos.filter((r) => {
      if (!q) return true;
      return `${r.name} ${r.description} ${(r.topics || []).join(" ")}`.toLowerCase().includes(q);
    }).slice(0, 12);

    $("radarUpdated").textContent = state.updatedAt ? `${t("updatedLbl")}: ${formatDisplayDate(state.updatedAt)}` : "";
    $("radarGrid").innerHTML = list.map((r) => `
      <a class="repo-card" href="${r.url}" target="_blank" rel="noopener noreferrer">
        <div>
          <div class="repo-head">
            <span class="repo-name">${r.name}</span>
            <span class="repo-date">${escHtml(formatDisplayDate(r.pushedAt))}</span>
          </div>
          <p class="repo-desc">${r.description || "GitHub Repository"}</p>
        </div>
        <div class="repo-foot">
          <span>${r.language}</span>
          ${r.stars > 0 ? `<span>★ ${r.stars}</span>` : ""}
        </div>
      </a>
    `).join("");
  }

  function bindEvents() {
    $("themeToggleBtn").addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    });

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyLang(btn.dataset.lang);
        renderFrontPage();
        renderNewsGrid();
        renderRadar();
      });
    });

    document.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.cat = chip.dataset.cat;
        document.querySelectorAll(".filter-chip").forEach((c) => c.classList.toggle("is-active", c === chip));
        renderNewsGrid();
      });
    });

    $("searchInput").addEventListener("input", (e) => {
      state.query = e.target.value;
      renderNewsGrid();
      renderRadar();
    });
  }

  async function init() {
    applyTheme(localStorage.getItem("outkast_theme") || "dark");
    const savedLang = localStorage.getItem("outkast_lang");
    const autoLang = (savedLang === "es" || savedLang === "en")
      ? savedLang
      : ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");

    const [newsRes, highlightsRes, reposRes] = await Promise.all([
      fetch("data/news.json", { cache: "no-store" }).then((r) => r.json()),
      fetch("data/highlights.json", { cache: "no-store" }).then((r) => r.json()).catch(() => ({ highlights: [] })),
      fetch("data/repos_live.json", { cache: "no-store" }).then((r) => r.json()),
    ]);
    state.news = newsRes.posts || [];
    state.highlights = highlightsRes.highlights || [];
    state.repos = reposRes.repos || [];
    state.updatedAt = reposRes.updatedAt || newsRes.updatedAt || "";

    applyLang(autoLang);
    renderFrontPage();
    renderNewsGrid();
    renderRadar();
    bindEvents();
  }

  init().catch((err) => console.error("0utKast Dispatch init failed:", err));
})();
