(() => {
  const I18N = {
    es: {
      skipToNews: "Ir a noticias",
      navFront: "Portada",
      navNews: "Noticias",
      navHighlights: "Destacadas",
      navRadar: "Radar GitHub",
      navComics: "0utKast Comics",
      searchPlaceholder: "Buscar...",
      latestLabel: "ÚLTIMA HORA",
      readFull: "Leer noticia",
      wireHeading: "Últimos Despachos",
      newsKicker: "HEMEROTECA DE CREACIONES",
      newsTitle: "Todas las Noticias y Lanzamientos",
      catAll: "Todas",
      catMods: "Mods",
      catComics: "Cómics",
      catShorts: "Cortos 4K",
      catAi: "IA & Cursos",
      catOther: "Otros Juegos",
      highlightsKicker: "RADAR EXTERNO · SELECCIÓN CURADA",
      highlightsTitle: "Noticias y Enlaces Destacados",
      topicAll: "Todas",
      topicAi: "IA",
      topicOreilly: "O'Reilly",
      topicDev: "Desarrollo",
      topicOss: "Open Source",
      readSummary: "Leer resumen",
      openSource: "Fuente",
      curatorNoteLbl: "Nota de 0utKast",
      noHighlights: "No hay enlaces destacados para ese filtro.",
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
      navRadar: "GitHub Radar",
      navComics: "0utKast Comics",
      searchPlaceholder: "Search...",
      latestLabel: "LATEST",
      readFull: "Read dispatch",
      wireHeading: "Latest Wire",
      newsKicker: "CREATIONS ARCHIVE",
      newsTitle: "All News & Releases",
      catAll: "All",
      catMods: "Mods",
      catComics: "Comics",
      catShorts: "4K Shorts",
      catAi: "AI & Courses",
      catOther: "Other Games",
      highlightsKicker: "EXTERNAL RADAR · CURATED PICKS",
      highlightsTitle: "Featured News & Links",
      topicAll: "All",
      topicAi: "AI",
      topicOreilly: "O'Reilly",
      topicDev: "Dev & Tools",
      topicOss: "Open Source",
      readSummary: "Read summary",
      openSource: "Source",
      curatorNoteLbl: "0utKast's Note",
      noHighlights: "No highlighted links match this filter.",
      radarKicker: "AUTO-SYNCED · GITHUB ACTIONS",
      radarTitle: "Live GitHub Repository Radar (0utKast)",
      updatedLbl: "Updated",
      noResults: "No dispatches match this filter.",
      footerArchive: "Archived legacy site",
      footerDesc: "0utKast Dispatch · Dynamic newsroom for mods, graphic novels, 4K animated shorts, and open-source courses.",
    }
  };

  const state = {
    news: [],
    highlights: [],
    repos: [],
    updatedAt: "",
    lang: "es",
    theme: "dark",
    cat: "all",
    highlightTopic: "all",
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

  function applyTheme(th) {
    state.theme = th === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = state.theme;
    localStorage.setItem("outkast_theme", state.theme);
  }

  function applyLang(lg) {
    state.lang = lg === "en" ? "en" : "es";
    document.documentElement.lang = state.lang;
    localStorage.setItem("outkast_lang", state.lang);
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    $("searchInput").placeholder = t("searchPlaceholder");
    document.querySelectorAll(".lang-btn").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.lang === state.lang ? "true" : "false");
    });
  }

  function renderFrontPage() {
    if (!state.news.length) return;
    const lead = state.news.find((p) => p.featured) || state.news[0];
    const m = lead[state.lang];
    const cat = lead.categoryLabel[state.lang];

    $("tickerLink").href = lead.url;
    $("tickerLink").textContent = m.title;
    $("tickerDate").textContent = lead.date;

    const ctas = (lead.links || []).slice(0, 3).map((lk) => {
      const lbl = state.lang === "es" ? lk.label_es : lk.label_en;
      const url = (state.lang === "en" && lk.url_en) ? lk.url_en : lk.url;
      return `<a class="btn btn-secondary" href="${url}" target="_blank" rel="noopener noreferrer">${lbl} ↗</a>`;
    }).join("");

    $("leadStory").innerHTML = `
      <article class="lead-card">
        <a class="lead-img-wrap" href="${lead.url}">
          <img src="${lead.image}" alt="${m.title}" width="1280" height="720" />
        </a>
        <div class="lead-body">
          <div class="post-meta-row">
            <span class="cat-badge">${cat}</span>
            <time datetime="${lead.date}">${lead.date}</time>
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

    $("wireList").innerHTML = state.news.slice(0, 6).map((p) => `
      <a class="wire-item" href="${p.url}">
        <div class="wire-item-meta">
          <span>${p.categoryLabel[state.lang].toUpperCase()}</span>
          <span class="wire-item-date">${p.date}</span>
        </div>
        <span class="wire-item-title">${p[state.lang].title}</span>
      </a>
    `).join("");
  }

  function renderNewsGrid() {
    const q = state.query.trim().toLowerCase();
    const filtered = state.news.filter((p) => {
      if (state.cat !== "all" && p.category !== state.cat) return false;
      if (!q) return true;
      const hay = `${p[state.lang].title} ${p[state.lang].summary} ${p[state.lang].tags.join(" ")}`.toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      $("newsGrid").innerHTML = `<p style="color:var(--text-dim)">${t("noResults")}</p>`;
      return;
    }

    $("newsGrid").innerHTML = filtered.map((p) => {
      const m = p[state.lang];
      const tagsHtml = (m.tags || []).slice(0, 3).map((tg) => `<span class="tag">${tg}</span>`).join("");
      const firstExt = (p.links || [])[0];
      const extUrl = firstExt ? ((state.lang === "en" && firstExt.url_en) ? firstExt.url_en : firstExt.url) : null;
      const extLbl = firstExt ? (state.lang === "es" ? firstExt.label_es : firstExt.label_en) : "";

      return `
        <article class="news-card">
          <a class="news-card-img" href="${p.url}">
            <img src="${p.image}" alt="${m.title}" loading="lazy" width="1280" height="720" />
          </a>
          <div class="news-card-body">
            <div>
              <div class="post-meta-row">
                <span class="cat-badge">${p.categoryLabel[state.lang]}</span>
                <time datetime="${p.date}">${p.date}</time>
              </div>
              <h3 class="news-card-title"><a href="${p.url}">${m.title}</a></h3>
              <p class="news-card-sum">${m.summary}</p>
              <div class="tag-row">${tagsHtml}</div>
            </div>
            <div class="card-links">
              <a href="${p.url}">${t("readFull")} →</a>
              ${extUrl ? `<a href="${extUrl}" target="_blank" rel="noopener noreferrer">${extLbl} ↗</a>` : ""}
            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  function renderHighlights() {
    const grid = $("highlightsGrid");
    if (!grid) return;
    const q = state.query.trim().toLowerCase();
    const filtered = state.highlights.filter((h) => {
      if (state.highlightTopic !== "all" && h.topic !== state.highlightTopic) return false;
      if (!q) return true;
      const m = h[state.lang] || {};
      const hay = `${m.title || ""} ${m.summary || ""} ${m.note || ""} ${h.source || ""} ${(m.tags || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      grid.innerHTML = `<p style="color:var(--text-dim)">${t("noHighlights")}</p>`;
      return;
    }

    const noteSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path></svg>';

    grid.innerHTML = filtered.map((h) => {
      const m = h[state.lang];
      const tagsHtml = (m.tags || []).slice(0, 4).map((tg) => `<span class="tag">${escHtml(tg)}</span>`).join("");
      const imgHtml = h.image
        ? `<a class="highlight-card-img" href="${escHtml(h.url)}"><img src="${escHtml(h.image)}" alt="${escHtml(m.title)}" loading="lazy" width="1280" height="720" /></a>`
        : "";
      const noteHtml = m.note
        ? `<div class="curator-note"><span class="curator-note-label">${noteSvg} ${escHtml(t("curatorNoteLbl"))}</span><p>${escHtml(m.note)}</p></div>`
        : "";

      return `
        <article class="highlight-card">
          ${imgHtml}
          <div class="highlight-card-body">
            <div>
              <div class="post-meta-row">
                <div class="badge-group">
                  <span class="source-badge">${escHtml(h.source)}</span>
                  <span class="cat-badge">${escHtml(h.topicLabel[state.lang])}</span>
                </div>
                <time datetime="${escHtml(h.date)}">${escHtml(h.date)}</time>
              </div>
              <h3 class="news-card-title"><a href="${escHtml(h.url)}">${escHtml(m.title)}</a></h3>
              <p class="news-card-sum">${escHtml(m.summary)}</p>
              ${noteHtml}
              <div class="tag-row">${tagsHtml}</div>
            </div>
            <div class="card-links">
              <a href="${escHtml(h.url)}">${escHtml(t("readSummary"))} →</a>
              <a href="${escHtml(h.source_url)}" target="_blank" rel="noopener noreferrer">${escHtml(t("openSource"))}: ${escHtml(h.source)} ↗</a>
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

    $("radarUpdated").textContent = state.updatedAt ? `${t("updatedLbl")}: ${state.updatedAt.slice(0, 10)}` : "";
    $("radarGrid").innerHTML = list.map((r) => `
      <a class="repo-card" href="${r.url}" target="_blank" rel="noopener noreferrer">
        <div>
          <div class="repo-head">
            <span class="repo-name">${r.name}</span>
            <span class="repo-date">${r.pushedAt}</span>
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
        renderHighlights();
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

    document.querySelectorAll(".highlight-filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.highlightTopic = chip.dataset.topic;
        document.querySelectorAll(".highlight-filter-chip").forEach((c) => c.classList.toggle("is-active", c === chip));
        renderHighlights();
      });
    });

    $("searchInput").addEventListener("input", (e) => {
      state.query = e.target.value;
      renderNewsGrid();
      renderHighlights();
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
      fetch("data/news.json").then((r) => r.json()),
      fetch("data/highlights.json").then((r) => r.json()).catch(() => ({ highlights: [] })),
      fetch("data/repos_live.json").then((r) => r.json()),
    ]);
    state.news = newsRes.posts || [];
    state.highlights = highlightsRes.highlights || [];
    state.repos = reposRes.repos || [];
    state.updatedAt = reposRes.updatedAt || newsRes.updatedAt || "";

    applyLang(autoLang);
    renderFrontPage();
    renderNewsGrid();
    renderHighlights();
    renderRadar();
    bindEvents();
  }

  init().catch((err) => console.error("0utKast Dispatch init failed:", err));
})();
