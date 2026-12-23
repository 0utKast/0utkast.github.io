(() => {
  const heroEl = document.getElementById("booksHero");
  const gridEl = document.getElementById("booksGrid");
  if (!heroEl || !gridEl) return;

  const I18N = {
    es: {
      kicker: "COLECCIÓN ILUSTRADA · GUÍA DE PARÍS",
      title: "Libros de Historia y Arquitectura de París",
      sub: "Serie de libros ilustrados escritos e investigados desde la distancia sobre los barrios históricos de París, maquetados como revistas editoriales y publicados en Amazon Kindle en español, francés e inglés.",
      note: "Nota editorial: Mientras estas ediciones permanecen en KDP Select, su enlace de lectura y compra apunta oficialmente a Amazon Kindle (archivo maestro resguardado en privado). El Vol. 6 en inglés está pendiente de activación.",
      seriesEsBtn: "Serie en Amazon (ES)",
      seriesFrBtn: "Serie Amazon (FR)",
      seriesEnBtn: "Amazon Series (EN)",
      authorBtn: "Ficha de Autor",
      statVols: "Volúmenes",
      statLive: "En Amazon Kindle",
      statLangs: "Idiomas",
      statAccess: "Kindle / KDP",
      filterAll: "Todas",
      filterEs: "Español (ES)",
      filterFr: "Français (FR)",
      filterEn: "English (EN)",
      buyAmazon: "Ver en Amazon",
      seriesLink: "Ver Serie",
      comingSoon: "Próximamente en Amazon",
      volPrefix: "VOL.",
      empty: "No hay libros disponibles para ese filtro.",
      loadErr: "No se pudo cargar el catálogo de libros en este momento.",
    },
    en: {
      kicker: "ILLUSTRATED SERIES · PARIS NEIGHBORHOOD GUIDES",
      title: "Illustrated History & Architecture Books of Paris",
      sub: "An illustrated magazine-style book series exploring the historic neighborhoods of Paris from afar—crafted with Typst and published on Amazon Kindle in Spanish, French, and English.",
      note: "Editorial notice: While these editions remain enrolled in Amazon KDP Select, reading links point directly to Amazon Kindle (full EPUB archive kept in private vault). Volume 6 English edition is pending release.",
      seriesEsBtn: "Amazon Series (ES)",
      seriesFrBtn: "Amazon Series (FR)",
      seriesEnBtn: "Amazon Series (EN)",
      authorBtn: "Author Page",
      statVols: "Volumes",
      statLive: "Live on Kindle",
      statLangs: "Languages",
      statAccess: "Kindle / KDP",
      filterAll: "All",
      filterEs: "Español (ES)",
      filterFr: "Français (FR)",
      filterEn: "English (EN)",
      buyAmazon: "View on Amazon",
      seriesLink: "Full Series",
      comingSoon: "Coming soon on Amazon",
      volPrefix: "VOL.",
      empty: "No books match this filter.",
      loadErr: "Could not load the books catalog right now.",
    },
  };

  const state = {
    catalog: null,
    lang: localStorage.getItem("outkast_lang") === "en" ? "en" : "es",
    editionFilter: "all",
  };

  const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || key;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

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

  function renderHero() {
    if (!state.catalog || !state.catalog.books.length) return;
    const books = state.catalog.books;
    let liveCount = 0;
    books.forEach((b) => {
      ["es", "fr", "en"].forEach((lg) => {
        if (b[lg] && b[lg].amazonUrl) liveCount += 1;
      });
    });

    const lead = books[books.length - 1];
    const coverImg = (lead[state.lang] && lead[state.lang].image) || lead.es.image;
    const series = state.catalog.series || {};

    heroEl.innerHTML = `
      <div class="cinema-hero-grid">
        <div class="cinema-hero-copy">
          <span class="section-kicker">${esc(t("kicker"))}</span>
          <h1 class="cinema-hero-title">${esc(t("title"))}</h1>
          <p class="cinema-hero-desc">${esc(t("sub"))}</p>
          <p class="books-kdp-note">${esc(t("note"))}</p>
          <div class="cta-row">
            <a class="btn btn-primary" href="${esc(series.es?.url || "#")}" target="_blank" rel="noopener noreferrer">${esc(t("seriesEsBtn"))} ↗</a>
            <a class="btn btn-secondary" href="${esc(series.en?.url || "#")}" target="_blank" rel="noopener noreferrer">${esc(t("seriesEnBtn"))} ↗</a>
            <a class="btn btn-secondary" href="${esc(series.fr?.url || "#")}" target="_blank" rel="noopener noreferrer">${esc(t("seriesFrBtn"))} ↗</a>
            <a class="btn btn-secondary" href="${esc(state.catalog.authorUrl || "#")}" target="_blank" rel="noopener noreferrer">${esc(t("authorBtn"))} ↗</a>
          </div>
          <div class="cinema-stats">
            <div class="cinema-stat"><strong>${books.length}</strong><span>${esc(t("statVols"))}</span></div>
            <div class="cinema-stat"><strong>${liveCount}</strong><span>${esc(t("statLive"))}</span></div>
            <div class="cinema-stat"><strong>ES · FR · EN</strong><span>${esc(t("statLangs"))}</span></div>
            <div class="cinema-stat"><strong>KDP</strong><span>${esc(t("statAccess"))}</span></div>
          </div>
        </div>

        <div class="books-hero-showcase">
          <img src="../assets/img/libros-paris-coleccion.webp" alt="${esc(t("title"))}" width="1280" height="720" />
          <span class="cinema-poster-caption">${esc(coverImg ? `Vols. 01–06 · ${state.catalog.author}` : state.catalog.author)}</span>
        </div>
      </div>
    `;
  }

  function renderFilterCounts() {
    if (!state.catalog) return;
    const books = state.catalog.books;
    const total = books.length * 3;
    const perLang = books.length;
    document.querySelectorAll("#booksFilterBar .filter-chip").forEach((chip) => {
      const f = chip.dataset.edition;
      if (f === "all") chip.textContent = `${t("filterAll")} (${total})`;
      if (f === "es") chip.textContent = `${t("filterEs")} (${perLang})`;
      if (f === "fr") chip.textContent = `${t("filterFr")} (${perLang})`;
      if (f === "en") chip.textContent = `${t("filterEn")} (${perLang})`;
      chip.classList.toggle("is-active", f === state.editionFilter);
    });
  }

  function renderGrid() {
    if (!state.catalog) return;
    renderFilterCounts();

    const series = state.catalog.series || {};
    const cards = [];
    const order = state.catalog.books.slice().reverse();

    order.forEach((book) => {
      ["es", "fr", "en"].forEach((edLang) => {
        if (state.editionFilter !== "all" && state.editionFilter !== edLang) return;
        const ed = book[edLang];
        if (!ed) return;
        const pillCls = edLang === "es" ? "lang-pill is-es" : edLang === "fr" ? "lang-pill is-fr" : "lang-pill is-en";
        const pillLbl = edLang.toUpperCase();
        const tagsHtml = (ed.tags || []).slice(0, 4).map((tg) => `<span class="tag">${esc(tg)}</span>`).join("");
        const serUrl = (series[edLang] && series[edLang].url) || series.es?.url || "#";

        const actionHtml = ed.amazonUrl
          ? `<a class="btn btn-primary book-buy-btn" href="${esc(ed.amazonUrl)}" target="_blank" rel="noopener noreferrer">${esc(t("buyAmazon"))} (${esc(pillLbl)}) ↗</a>`
          : `<span class="book-pending-pill">${esc(t("comingSoon"))}</span>`;

        cards.push(`
          <article class="book-card">
            <a class="book-cover-wrap" href="${esc(ed.amazonUrl || serUrl)}" target="_blank" rel="noopener noreferrer">
              <img src="../${esc(ed.image)}" alt="${esc(ed.title)}" loading="lazy" width="600" height="849" />
            </a>
            <div class="book-card-body">
              <div>
                <div class="post-meta-row">
                  <div class="badge-group">
                    <span class="${pillCls}">${esc(pillLbl)}</span>
                    <span class="cat-badge cat-libros">${esc(t("volPrefix"))} ${esc(book.volumeNumber)}</span>
                  </div>
                  <time datetime="${esc(book.date)}">${esc(formatDisplayDate(book.date))}</time>
                </div>
                <h3 class="news-card-title">${esc(ed.title)}</h3>
                <p class="short-sub">${esc(ed.subtitle)}</p>
                <p class="news-card-sum">${esc(ed.synopsis)}</p>
                <div class="tag-row">${tagsHtml}</div>
              </div>
              <div class="book-actions">
                ${actionHtml}
                <div class="card-links">
                  <a href="${esc(serUrl)}" target="_blank" rel="noopener noreferrer">${esc(t("seriesLink"))} ↗</a>
                  <a href="../posts/coleccion-libros-paris-amazon.html">${state.lang === "es" ? "Ver Noticia →" : "Read Dispatch →"}</a>
                </div>
              </div>
            </div>
          </article>
        `);
      });
    });

    gridEl.innerHTML = cards.length
      ? cards.join("")
      : `<p style="color:var(--text-dim)">${esc(t("empty"))}</p>`;
  }

  function renderSubnav(show, isPrivatePreview, isAuthenticated = false) {
    const subnav = document.getElementById("booksSubnav");
    if (!subnav) return;
    if (!show) {
      subnav.hidden = true;
      return;
    }
    const guidesCfg = state.catalog?.parisWebGuides || {};
    const subHref = guidesCfg.subpageUrl || "guias-paris/index.html";
    const kindleLabel = state.lang === "es" ? "Catálogo Amazon Kindle" : "Amazon Kindle Catalog";
    const guidesLabel = state.lang === "es" ? "Guías de París · Lector Web + Audio" : "Paris Guides · Web Reader & Audio";
    const relAttr = isPrivatePreview ? ' rel="nofollow"' : "";
    const badgeText = isAuthenticated
      ? (state.lang === "es" ? "Vista Privada" : "Private View")
      : (state.lang === "es" ? "🔒 Acceso Privado" : "🔒 Private Access");
    const badgeHtml = isPrivatePreview
      ? `<span class="paris-subnav-badge">${badgeText}</span>`
      : "";

    subnav.innerHTML = `
      <a class="books-subnav-link is-active" href="index.html">${esc(kindleLabel)}</a>
      <a class="books-subnav-link" href="${esc(subHref)}"${relAttr}>${esc(guidesLabel)} ${badgeHtml}</a>
    `;
    subnav.hidden = false;
  }

  async function checkParisWebGuidesAccess() {
    const guidesCfg = state.catalog?.parisWebGuides;
    if (!guidesCfg) return;
    if (guidesCfg.public === true) {
      state.showGuides = true;
      state.guidesPrivate = false;
      state.guidesAuth = false;
      renderSubnav(true, false, false);
      return;
    }
    state.showGuides = true;
    state.guidesPrivate = true;
    state.guidesAuth = false;
    renderSubnav(true, true, false);
    const workerBase = String(guidesCfg.workerBaseUrl || "").replace(/\/+$/, "");
    if (!workerBase) return;
    try {
      const res = await fetch(`${workerBase}/api/session`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) return;
      const sess = await res.json();
      if (sess.hasPublicContent) {
        state.guidesPrivate = false;
        state.guidesAuth = Boolean(sess.authenticated);
        renderSubnav(true, false, state.guidesAuth);
      } else if (sess.authenticated) {
        state.guidesPrivate = true;
        state.guidesAuth = true;
        renderSubnav(true, true, true);
      }
    } catch {
      // keep visible with locked private badge on network failure
    }
  }

  function bindEvents() {
    document.querySelectorAll("#booksFilterBar .filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.editionFilter = chip.dataset.edition;
        renderGrid();
      });
    });

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.dataset.lang === "en" ? "en" : "es";
        renderHero();
        renderGrid();
        if (state.showGuides) {
          renderSubnav(true, Boolean(state.guidesPrivate), Boolean(state.guidesAuth));
        }
      });
    });
  }

  async function init() {
    try {
      const res = await fetch("../data/books.json", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load books.json");
      state.catalog = await res.json();
      renderHero();
      renderGrid();
      bindEvents();
      checkParisWebGuidesAccess();
    } catch {
      heroEl.innerHTML = `<p class="inline-status is-error">${esc(t("loadErr"))}</p>`;
    }
  }

  init();
})();
