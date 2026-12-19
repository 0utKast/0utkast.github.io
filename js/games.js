(() => {
  const heroEl = document.getElementById("gamesHero");
  const gridEl = document.getElementById("gamesGrid");
  if (!heroEl || !gridEl) return;

  const I18N = {
    es: {
      kicker: "JUEGOS WEB · WEBGPU + IA LOCAL + UNREAL ENGINE",
      playNow: "Jugar ahora en navegador (WebGPU)",
      readDispatch: "Leer noticia de lanzamiento",
      noteLabel: "Nota técnica:",
      noteText: "Funciona directamente en Chrome o Edge de escritorio con aceleración WebGPU, sin descargas ni instaladores (caché local automática tras el primer inicio).",
      statGames: "Juegos disponibles",
      statEngine: "Motor",
      statRuntime: "Formato web",
      statInstall: "Instalación",
      installZero: "0 MB",
      filterAll: "Todos",
      filterWebgpu: "WebGPU",
      filterAi: "IA Local (WebGPU)",
      filterUe5: "Unreal Engine 5.9",
      controlsLbl: "Controles",
      requirementsLbl: "Requisitos",
      sizeLbl: "Carga inicial",
      empty: "No hay juegos disponibles para ese filtro.",
      loadErr: "No se pudo cargar el catálogo de juegos en este momento.",
    },
    en: {
      kicker: "WEB GAMES · WEBGPU + LOCAL AI + UNREAL ENGINE",
      playNow: "Play now in browser (WebGPU)",
      readDispatch: "Read launch dispatch",
      noteLabel: "Technical note:",
      noteText: "Runs directly in desktop Chrome or Edge with WebGPU acceleration—no installers or plugins required (automatically cached via Service Worker after first launch).",
      statGames: "Playable games",
      statEngine: "Engine",
      statRuntime: "Web runtime",
      statInstall: "Install size",
      installZero: "0 MB",
      filterAll: "All",
      filterWebgpu: "WebGPU",
      filterAi: "Local AI (WebGPU)",
      filterUe5: "Unreal Engine 5.9",
      controlsLbl: "Controls",
      requirementsLbl: "Requirements",
      sizeLbl: "Initial load",
      empty: "No games match this filter.",
      loadErr: "Could not load the games catalog right now.",
    },
  };

  const state = {
    catalog: null,
    lang: localStorage.getItem("outkast_lang") === "en" ? "en" : "es",
    filter: "all",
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

  const playSvg =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>';
  const bigPlaySvg =
    '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true"><polygon points="7 4 21 12 7 20 7 4"></polygon></svg>';

  function renderHero() {
    if (!state.catalog || !state.catalog.games.length) return;
    const games = state.catalog.games;
    const feat = games.find((g) => g.featured) || games[0];
    const meta = feat[state.lang] || feat.es;

    heroEl.innerHTML = `
      <div class="cinema-hero-grid">
        <div class="cinema-hero-copy">
          <span class="section-kicker">${esc(t("kicker"))}</span>
          <h1 class="cinema-hero-title">${esc(meta.title)}</h1>
          <p class="cinema-hero-sub" style="color:var(--cat-juegos)">${esc(meta.subtitle)}</p>
          <p class="cinema-hero-desc">${esc(meta.summary)}</p>
          <p class="games-note"><strong>${esc(t("noteLabel"))}</strong> ${esc(t("noteText"))}</p>
          <div class="cta-row">
            <a class="btn btn-primary" href="${esc(feat.playUrl)}" target="_blank" rel="noopener noreferrer">
              ${playSvg} ${esc(t("playNow"))} ↗
            </a>
            ${feat.dispatchUrl ? `<a class="btn btn-secondary" href="${esc(feat.dispatchUrl)}">${esc(t("readDispatch"))} →</a>` : ""}
          </div>
          <div class="cinema-stats">
            <div class="cinema-stat"><strong>${games.length}</strong><span>${esc(t("statGames"))}</span></div>
            <div class="cinema-stat"><strong>${esc(feat.engineShort || feat.engine)}</strong><span>${esc(t("statEngine"))}</span></div>
            <div class="cinema-stat"><strong>WebGPU</strong><span>${esc(t("statRuntime"))}</span></div>
            <div class="cinema-stat"><strong>${esc(t("installZero"))}</strong><span>${esc(t("statInstall"))}</span></div>
          </div>
        </div>

        <a class="cinema-poster-btn" href="${esc(feat.playUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(meta.title)}">
          <img src="../${esc(feat.image)}" alt="${esc(meta.title)}" width="1280" height="720" />
          <span class="cinema-play-badge">${bigPlaySvg}</span>
          <span class="cinema-poster-caption">${esc(feat.runtime)} · ${esc(meta.statusLabel)}</span>
        </a>
      </div>
    `;
  }

  function renderFilterCounts() {
    if (!state.catalog) return;
    const games = state.catalog.games;
    const webgpuCount = games.filter((g) => g.runtimeKey === "webgpu").length;
    const aiCount = games.filter((g) => g.engineKey === "webgpu-ai").length;
    const ue5Count = games.filter((g) => g.engineKey === "ue5").length;

    document.querySelectorAll("#gamesFilterBar .filter-chip").forEach((chip) => {
      const f = chip.dataset.filter;
      if (f === "all") chip.textContent = `${t("filterAll")} (${games.length})`;
      if (f === "webgpu") chip.textContent = `${t("filterWebgpu")} (${webgpuCount})`;
      if (f === "webgpu-ai") chip.textContent = `${t("filterAi")} (${aiCount})`;
      if (f === "ue5") chip.textContent = `${t("filterUe5")} (${ue5Count})`;
      chip.classList.toggle("is-active", f === state.filter);
    });
  }

  function renderGrid() {
    if (!state.catalog) return;
    renderFilterCounts();

    const filtered = state.catalog.games.filter((g) => {
      if (state.filter === "all") return true;
      return g.runtimeKey === state.filter || g.engineKey === state.filter;
    });

    const cards = filtered.map((game) => {
      const m = game[state.lang] || game.es;
      const tagsHtml = (m.tags || []).slice(0, 5).map((tg) => `<span class="tag">${esc(tg)}</span>`).join("");

      return `
        <article class="game-card">
          <a class="game-cover-wrap" href="${esc(game.playUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(m.title)}">
            <img src="../${esc(game.image)}" alt="${esc(m.title)}" loading="lazy" width="1280" height="720" />
            <span class="cinema-play-badge compact">${playSvg}</span>
            <span class="game-status-pill">${esc(m.statusLabel)} · ${esc(game.downloadSize)}</span>
          </a>
          <div class="game-card-body">
            <div>
              <div class="post-meta-row">
                <div class="badge-group">
                  <span class="cat-badge cat-juegos">${esc(game.engine)}</span>
                  <span class="source-badge">${esc(game.runtime)}</span>
                </div>
                <time datetime="${esc(game.date)}">${esc(formatDisplayDate(game.date))}</time>
              </div>
              <h3 class="news-card-title">${esc(m.title)}</h3>
              <p class="short-sub" style="color:var(--cat-juegos)">${esc(m.subtitle)}</p>
              <p class="news-card-sum">${esc(m.summary)}</p>
              <dl class="game-specs">
                <div><dt>${esc(t("controlsLbl"))}</dt><dd>${esc(m.controls)}</dd></div>
                <div><dt>${esc(t("requirementsLbl"))}</dt><dd>${esc(m.requirements)}</dd></div>
              </dl>
              <div class="tag-row">${tagsHtml}</div>
            </div>
            <div class="game-actions">
              <a class="btn btn-primary game-play-btn" href="${esc(game.playUrl)}" target="_blank" rel="noopener noreferrer">
                ${playSvg} ${esc(t("playNow"))} ↗
              </a>
              <div class="card-links">
                ${game.dispatchUrl ? `<a href="${esc(game.dispatchUrl)}">${esc(t("readDispatch"))} →</a>` : ""}
                <a href="${esc(game.playUrl)}" target="_blank" rel="noopener noreferrer">${esc(t("sizeLbl"))}: ${esc(game.downloadSize)} ↗</a>
              </div>
            </div>
          </div>
        </article>
      `;
    });

    gridEl.innerHTML = cards.length
      ? cards.join("")
      : `<p style="color:var(--text-dim)">${esc(t("empty"))}</p>`;
  }

  function bindEvents() {
    document.querySelectorAll("#gamesFilterBar .filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.filter = chip.dataset.filter;
        renderGrid();
      });
    });

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.dataset.lang === "en" ? "en" : "es";
        renderHero();
        renderGrid();
      });
    });
  }

  async function init() {
    try {
      const res = await fetch("../data/games.json", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load games.json");
      state.catalog = await res.json();
      renderHero();
      renderGrid();
      bindEvents();
    } catch {
      heroEl.innerHTML = `<p class="inline-status is-error">${esc(t("loadErr"))}</p>`;
    }
  }

  init();
})();
