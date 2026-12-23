(() => {
  const DEFAULT_WORKER_URL = "https://libros.videotutoriales.com";
  const heroEl = document.getElementById("parisGuidesHero");
  const contentEl = document.getElementById("parisGuidesContent");
  const gateEl = document.getElementById("parisGuidesGate");
  const gridEl = document.getElementById("parisGuidesGrid");
  const filterBar = document.getElementById("parisFilterBar");
  const sessionBar = document.getElementById("parisSessionBar");
  if (!heroEl || !contentEl || !gateEl || !gridEl) return;

  const I18N = {
    es: {
      kicker: "LECTOR WEB + AUDIOLIBRO SINCRONIZADO · GUÍA DE PARÍS",
      title: "Guías de París (Vols. 01–08)",
      sub: "Ediciones digitales interactivas con lectura página a página en PDF de alta definición y narración documental sincronizada (Qwen3-TTS). Haz clic en cualquier volumen para leerlo y escucharlo directamente en el navegador.",
      privateNote: "Vista privada activa: estos volúmenes siguen ocultos al público y no indexados mientras duren sus restricciones en Amazon KDP Select.",
      statVols: "Volúmenes",
      statPages: "Páginas totales",
      statChapters: "Historias narradas",
      statAudio: "Audio total",
      filterAll: "Todos",
      filter1: "1er Arr.",
      filter2: "2e Arr.",
      readListen: "Leer y Escuchar en el Navegador →",
      fullAudioTitle: "Audiolibro completo sin cortes",
      downloadFullMp3: "⬇ Descargar MP3 completo",
      viewAmazon: "Ver en Amazon ↗",
      badgePrivate: "PRIVADO · KDP",
      badgePublic: "PÚBLICO",
      audioTag: "AUDIO ES",
      pagesUnit: "págs.",
      chaptersUnit: "historias",
      chaptersSummary: "Ver índice de historias narradas",
      pageAbbr: "p.",
      sessionLabel: "Sesión privada desbloqueada en este navegador.",
      lockBtn: "Cerrar vista privada",
      gateKicker: "ACCESO PRIVADO · KDP SELECT",
      gateTitle: "Guías de París — Lector Web con Audio",
      gateDesc: "Este subapartado contiene la biblioteca interactiva con PDF y audiolibro sincronizado. De momento permanece oculto y protegido con clave privada por motivos de publicación en Amazon.",
      gateLabel: "Clave de acceso",
      gatePlaceholder: "Introduce tu clave privada...",
      gateSubmit: "Desbloquear biblioteca",
      gateBack: "← Volver a Libros",
      gateInvalid: "Clave incorrecta. Inténtalo de nuevo.",
      gateErr: "No se pudo conectar con el servidor privado de libros.",
      empty: "No hay volúmenes disponibles para ese distrito.",
    },
    en: {
      kicker: "WEB READER + SYNCED AUDIOBOOK · PARIS GUIDES",
      title: "Paris Guides (Vols. 01–08)",
      sub: "Interactive digital editions featuring high-DPI page-by-page PDF reading paired with synchronized documentary narration (Qwen3-TTS). Open any volume to read and listen directly in your browser.",
      privateNote: "Private preview active: these volumes remain hidden from the public and excluded from search indexing while enrolled in Amazon KDP Select.",
      statVols: "Volumes",
      statPages: "Total pages",
      statChapters: "Narrated stories",
      statAudio: "Total audio",
      filterAll: "All",
      filter1: "1st Arr.",
      filter2: "2nd Arr.",
      readListen: "Read & Listen in Browser →",
      fullAudioTitle: "Full Uncut Audiobook",
      downloadFullMp3: "⬇ Download Full MP3",
      viewAmazon: "View on Amazon ↗",
      badgePrivate: "PRIVATE · KDP",
      badgePublic: "PUBLIC",
      audioTag: "AUDIO ES",
      pagesUnit: "pp.",
      chaptersUnit: "stories",
      chaptersSummary: "View narrated stories index",
      pageAbbr: "p.",
      sessionLabel: "Private preview unlocked in this browser.",
      lockBtn: "Lock private view",
      gateKicker: "PRIVATE ACCESS · KDP SELECT",
      gateTitle: "Paris Guides — Web Reader & Audio",
      gateDesc: "This subsection hosts the interactive PDF and synchronized audiobook library. It currently remains hidden and password-protected due to Amazon KDP publishing exclusivity.",
      gateLabel: "Access key",
      gatePlaceholder: "Enter your private access key...",
      gateSubmit: "Unlock library",
      gateBack: "← Back to Books",
      gateInvalid: "Incorrect key. Please try again.",
      gateErr: "Could not reach the private books server.",
      empty: "No volumes match this district filter.",
    },
  };

  const state = {
    workerBase: DEFAULT_WORKER_URL,
    lang: localStorage.getItem("outkast_lang") === "en" ? "en" : "es",
    arrFilter: "all",
    data: null,
  };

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

  function fmtDuration(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
    return `${m}m`;
  }

  function fmtShortTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, "0")}`;
  }

  function renderGate(errorMsg = "") {
    heroEl.hidden = true;
    contentEl.hidden = true;
    gateEl.hidden = false;

    const errHtml = errorMsg
      ? `<p class="inline-status is-error" role="alert">${esc(errorMsg)}</p>`
      : "";

    gateEl.innerHTML = `
      <div class="paris-gate-card">
        <span class="section-kicker paris-gate-kicker">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <rect x="3" y="11" width="18" height="10" rx="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
          ${esc(t("gateKicker"))}
        </span>
        <h1>${esc(t("gateTitle"))}</h1>
        <p class="paris-gate-desc">${esc(t("gateDesc"))}</p>
        ${errHtml}
        <form id="parisUnlockForm" class="paris-gate-form">
          <label for="parisKeyInput">${esc(t("gateLabel"))}</label>
          <div class="paris-gate-row">
            <input type="password" id="parisKeyInput" name="key" autocomplete="current-password" placeholder="${esc(t("gatePlaceholder"))}" required />
            <button type="submit" class="btn btn-primary" id="parisUnlockBtn">${esc(t("gateSubmit"))}</button>
          </div>
        </form>
        <div class="paris-gate-foot">
          <a href="../index.html">${esc(t("gateBack"))}</a>
        </div>
      </div>
    `;

    const form = document.getElementById("parisUnlockForm");
    const input = document.getElementById("parisKeyInput");
    const btn = document.getElementById("parisUnlockBtn");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const key = (input?.value || "").trim();
      if (!key) return;
      btn.disabled = true;
      try {
        const res = await fetch(`${state.workerBase}/api/unlock`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key }),
        });
        if (res.ok) {
          await loadCatalog();
          return;
        }
        renderGate(t("gateInvalid"));
      } catch {
        renderGate(t("gateErr"));
      }
    });
  }

  function formatArrLabel(arrKey) {
    const num = parseInt(String(arrKey || ""), 10);
    if (!Number.isFinite(num)) return String(arrKey || "");
    if (state.lang === "en") {
      const ord = num === 1 ? "st" : num === 2 ? "nd" : num === 3 ? "rd" : "th";
      return `${num}${ord} Arr.`;
    }
    return `${num}${num === 1 ? "er" : "e"} Arr.`;
  }

  function renderHero() {
    const books = state.data?.books || [];
    const totalPages = books.reduce((sum, b) => sum + (Number(b.pagesCount) || 0), 0);
    const totalChapters = books.reduce((sum, b) => sum + (Number(b.chaptersCount) || 0), 0);
    const totalSec = books.reduce((sum, b) => sum + (Number(b.totalDurationSec) || 0), 0);
    const isPrivate = !state.data?.publicAccess;
    const maxVolNum = books.reduce((m, b) => Math.max(m, parseInt(b.volumeNumber, 10) || 0), 0);
    const maxVolStr = String(maxVolNum).padStart(2, "0");
    const heroTitle = maxVolNum > 0
      ? (state.lang === "en" ? `Paris Guides (Vols. 01–${maxVolStr})` : `Guías de París (Vols. 01–${maxVolStr})`)
      : t("title");

    heroEl.hidden = false;
    heroEl.innerHTML = `
      <div class="paris-hero-inner">
        <span class="section-kicker">${esc(t("kicker"))}</span>
        <h1 class="cinema-hero-title">${esc(heroTitle)}</h1>
        <p class="cinema-hero-desc">${esc(t("sub"))}</p>
        ${isPrivate ? `<p class="books-kdp-note">${esc(t("privateNote"))}</p>` : ""}
        <div class="cinema-stats paris-hero-stats">
          <div class="cinema-stat"><strong>${books.length}</strong><span>${esc(t("statVols"))}</span></div>
          <div class="cinema-stat"><strong>${totalPages}</strong><span>${esc(t("statPages"))}</span></div>
          <div class="cinema-stat"><strong>${totalChapters}</strong><span>${esc(t("statChapters"))}</span></div>
          <div class="cinema-stat"><strong>${esc(fmtDuration(totalSec))}</strong><span>${esc(t("statAudio"))}</span></div>
        </div>
      </div>
    `;
  }

  function renderSessionBar() {
    if (!sessionBar) return;
    if (state.data?.authenticated && !state.data?.publicAccess) {
      sessionBar.hidden = false;
      sessionBar.innerHTML = `
        <span class="paris-session-text">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          </svg>
          ${esc(t("sessionLabel"))}
        </span>
        <button type="button" class="btn btn-secondary paris-lock-btn" id="parisLockBtn">${esc(t("lockBtn"))}</button>
      `;
      document.getElementById("parisLockBtn")?.addEventListener("click", async () => {
        try {
          await fetch(`${state.workerBase}/api/lock`, {
            method: "POST",
            credentials: "include",
          });
        } catch {}
        await loadCatalog();
      });
    } else {
      sessionBar.hidden = true;
      sessionBar.innerHTML = "";
    }
  }

  function renderFilters() {
    if (!filterBar || !state.data) return;
    const books = state.data.books || [];
    const counts = new Map();
    for (const b of books) {
      if (!b.arrKey) continue;
      counts.set(b.arrKey, (counts.get(b.arrKey) || 0) + 1);
    }
    const sortedKeys = Array.from(counts.keys()).sort((a, b) => {
      const na = parseInt(a, 10) || 999;
      const nb = parseInt(b, 10) || 999;
      return na - nb || String(a).localeCompare(String(b));
    });
    if (state.arrFilter !== "all" && !counts.has(state.arrFilter)) {
      state.arrFilter = "all";
    }
    const chips = [
      `<button type="button" class="filter-chip${state.arrFilter === "all" ? " is-active" : ""}" data-arr="all">${esc(`${t("filterAll")} (${books.length})`)}</button>`,
      ...sortedKeys.map((k) => {
        const active = state.arrFilter === k ? " is-active" : "";
        return `<button type="button" class="filter-chip${active}" data-arr="${esc(k)}">${esc(`${formatArrLabel(k)} (${counts.get(k)})`)}</button>`;
      }),
    ];
    filterBar.innerHTML = chips.join("\n            ");
  }

  function renderGrid() {
    const books = (state.data?.books || []).filter(
      (b) => state.arrFilter === "all" || b.arrKey === state.arrFilter
    );
    renderFilters();

    if (!books.length) {
      gridEl.innerHTML = `<p style="color:var(--text-dim)">${esc(t("empty"))}</p>`;
      return;
    }

    gridEl.innerHTML = books
      .map((b) => {
        const meta = b[state.lang] || b.es || {};
        const isPub = b.visibility === "public";
        const visCls = isPub ? "paris-visibility-badge is-public" : "paris-visibility-badge is-private";
        const visLbl = isPub ? t("badgePublic") : t("badgePrivate");
        const amazonUrl = meta.amazonUrl || (b.es && b.es.amazonUrl) || null;
        const safeSlug = String(meta.shortTitle || b.slug || "")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^A-Za-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "");
        const dlName = `Barrio_${b.volumeNumber}_${safeSlug || b.slug}_Completo.mp3`;
        const fullAudioBoxHtml = b.fullAudioUrl
          ? `
                <div class="paris-full-audio-box">
                  <div class="paris-full-audio-head">
                    <span>${esc(t("fullAudioTitle"))}</span>
                    <span>${esc(b.totalDurationLabel)}${b.fullAudioSizeMb ? ` · ${esc(b.fullAudioSizeMb)} MB` : ""}</span>
                  </div>
                  <audio class="paris-full-audio-player" controls preload="none" src="${esc(b.fullAudioUrl)}"></audio>
                </div>`
          : "";
        const fullAudioDlBtnHtml = b.fullAudioUrl && b.allowAudioDownload !== false
          ? `<a class="btn btn-secondary book-buy-btn paris-dl-full-btn" href="${esc(b.fullAudioUrl)}?download=1&name=${encodeURIComponent(dlName)}">${esc(t("downloadFullMp3"))}${b.fullAudioSizeMb ? ` (${esc(b.fullAudioSizeMb)} MB)` : ""}</a>`
          : "";
        const chItems = (b.chapters || [])
          .map(
            (ch) => `
            <li>
              <span class="paris-ch-id">${esc(String(ch.id || "").toUpperCase())}</span>
              <span class="paris-ch-title">${esc(ch.title)}</span>
              <span class="paris-ch-meta">${esc(t("pageAbbr"))} ${esc(ch.start_page)}–${esc(ch.end_page)} · ${esc(fmtShortTime(ch.duration_s))}</span>
            </li>`
          )
          .join("");

        return `
          <article class="paris-guide-card">
            <a class="book-cover-wrap paris-guide-cover" href="${esc(b.readerUrl)}" target="_blank" rel="noopener noreferrer">
              <img src="${esc(b.coverUrl)}" alt="${esc(meta.title || b.slug)}" loading="lazy" width="600" height="849" />
              <span class="${visCls}">${esc(visLbl)}</span>
            </a>
            <div class="book-card-body">
              <div>
                <div class="post-meta-row">
                  <div class="badge-group">
                    <span class="cat-badge cat-libros">VOL. ${esc(b.volumeNumber)}</span>
                    <span class="lang-pill is-es">${esc(t("audioTag"))}</span>
                  </div>
                  <span class="paris-arr-label">${esc(b.arrondissement)}</span>
                </div>
                <h3 class="news-card-title">${esc(meta.title || b.slug)}</h3>
                <p class="news-card-sum">${esc(meta.synopsis || "")}</p>
                <div class="paris-guide-stats">
                  <span><strong>${esc(b.pagesCount)}</strong> ${esc(t("pagesUnit"))}</span>
                  <span><strong>${esc(b.chaptersCount)}</strong> ${esc(t("chaptersUnit"))}</span>
                  <span><strong>${esc(b.totalDurationLabel)}</strong></span>
                  <span>PDF ${esc(b.pdfSizeMb)} MB</span>
                </div>
                <details class="paris-chapters-details">
                  <summary>${esc(t("chaptersSummary"))}</summary>
                  <ul class="paris-chapters-list">${chItems}</ul>
                </details>${fullAudioBoxHtml}
              </div>
              <div class="book-actions">
                <a class="btn btn-primary book-buy-btn" href="${esc(b.readerUrl)}" target="_blank" rel="noopener noreferrer">${esc(t("readListen"))}</a>
                ${fullAudioDlBtnHtml}
                ${amazonUrl ? `<div class="card-links"><a href="${esc(amazonUrl)}" target="_blank" rel="noopener noreferrer">${esc(t("viewAmazon"))}</a></div>` : ""}
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderAll() {
    if (!state.data || (!state.data.authenticated && !(state.data.books || []).length)) {
      renderGate();
      return;
    }
    gateEl.hidden = true;
    contentEl.hidden = false;
    renderSessionBar();
    renderHero();
    renderGrid();
  }

  async function loadCatalog() {
    try {
      const booksRes = await fetch("../../data/books.json", { cache: "no-store" });
      if (booksRes.ok) {
        const bJson = await booksRes.json();
        if (bJson?.parisWebGuides?.workerBaseUrl) {
          state.workerBase = String(bJson.parisWebGuides.workerBaseUrl).replace(/\/+$/, "");
        }
      }
    } catch {}

    try {
      const res = await fetch(`${state.workerBase}/api/catalog`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
      renderAll();
    } catch {
      renderGate(t("gateErr"));
    }
  }

  filterBar?.addEventListener("click", (e) => {
    const chip = e.target.closest(".filter-chip");
    if (!chip || !filterBar.contains(chip)) return;
    state.arrFilter = chip.dataset.arr || "all";
    renderGrid();
  });

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.lang = btn.dataset.lang === "en" ? "en" : "es";
      renderAll();
    });
  });

  loadCatalog();
})();
