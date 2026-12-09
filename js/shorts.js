(() => {
  const heroEl = document.getElementById("shortsHero");
  const gridEl = document.getElementById("shortsGrid");
  const modalEl = document.getElementById("cinemaModal");
  if (!heroEl || !gridEl || !modalEl) return;

  const I18N = {
    es: {
      featuredTag: "ESTRENO DESTACADO · 4K UHD",
      watchEs: "Ver en Español",
      watchEn: "Ver en Inglés",
      watchTrailer: "Tráiler 4K",
      statFilms: "Cortometrajes",
      statEditions: "Versiones ES / EN",
      statQuality: "Resolución Nativa",
      statAccess: "Gratuitos · YouTube",
      badgeEs: "Audio Español",
      badgeEn: "English Audio",
      watchHere: "Ver aquí",
      openYoutube: "YouTube",
      readComic: "Leer Cómic",
      nexusMod: "Mod Nexus",
      readDispatch: "Ver Noticia",
      filterAll: "Todas",
      filterEs: "Audio Español",
      filterEn: "English Audio",
      empty: "No hay versiones disponibles para ese filtro.",
      loadErr: "No se pudo cargar el catálogo de cortos en este momento.",
      modalSwitchEs: "Español (ES)",
      modalSwitchEn: "English (EN)",
      modalSwitchTrailer: "Tráiler 4K",
      modalClose: "Cerrar",
    },
    en: {
      featuredTag: "FEATURED PREMIERE · 4K UHD",
      watchEs: "Watch in Spanish",
      watchEn: "Watch in English",
      watchTrailer: "4K Trailer",
      statFilms: "Short Films",
      statEditions: "EN / ES Editions",
      statQuality: "Native Resolution",
      statAccess: "Free · YouTube",
      badgeEs: "Audio Español",
      badgeEn: "English Audio",
      watchHere: "Watch here",
      openYoutube: "YouTube",
      readComic: "Read Comic",
      nexusMod: "Nexus Mod",
      readDispatch: "Read Dispatch",
      filterAll: "All",
      filterEs: "Spanish Audio",
      filterEn: "English Audio",
      empty: "No editions match this filter.",
      loadErr: "Could not load the short films catalog right now.",
      modalSwitchEs: "Español (ES)",
      modalSwitchEn: "English (EN)",
      modalSwitchTrailer: "4K Trailer",
      modalClose: "Close",
    },
  };

  const state = {
    catalog: null,
    lang: localStorage.getItem("outkast_lang") === "en" ? "en" : "es",
    editionFilter: "all",
    modal: { open: false, slug: null, track: "es" },
  };

  const $ = (id) => document.getElementById(id);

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

  const playSvg =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>';
  const bigPlaySvg =
    '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true"><polygon points="7 4 21 12 7 20 7 4"></polygon></svg>';

  function renderHero() {
    if (!state.catalog || !state.catalog.shorts.length) return;
    const items = state.catalog.shorts;
    const feat = items.find((s) => s.featured) || items[0];
    const meta = feat[state.lang];
    const esMeta = feat.es;
    const enMeta = feat.en;
    const totalVersions = items.length * 2;
    const primaryTrack = state.lang === "en" ? "en" : "es";

    heroEl.innerHTML = `
      <div class="cinema-hero-grid">
        <div class="cinema-hero-copy">
          <span class="section-kicker">SHORT #${esc(feat.issueNumber)} · ${esc(t("featuredTag"))}</span>
          <h1 class="cinema-hero-title">${esc(meta.title)}</h1>
          <p class="cinema-hero-sub">${esc(meta.subtitle)} · ${esc(feat.universe)}</p>
          <p class="cinema-hero-desc">${esc(meta.synopsis)}</p>
          <div class="cta-row">
            <button type="button" class="btn btn-primary" data-play-slug="${esc(feat.slug)}" data-play-track="es">
              ${playSvg} ${esc(t("watchEs"))} (${esc(esMeta.duration)})
            </button>
            <button type="button" class="btn btn-secondary" data-play-slug="${esc(feat.slug)}" data-play-track="en">
              ${playSvg} ${esc(t("watchEn"))} (${esc(enMeta.duration)})
            </button>
            <button type="button" class="btn btn-secondary" data-play-slug="${esc(feat.slug)}" data-play-track="trailer">
              ${esc(t("watchTrailer"))} (${esc(feat.trailer.duration)})
            </button>
          </div>
          <div class="cinema-stats">
            <div class="cinema-stat"><strong>${items.length}</strong><span>${esc(t("statFilms"))}</span></div>
            <div class="cinema-stat"><strong>${totalVersions}</strong><span>${esc(t("statEditions"))}</span></div>
            <div class="cinema-stat"><strong>4K 60fps</strong><span>${esc(t("statQuality"))}</span></div>
            <div class="cinema-stat"><strong>100%</strong><span>${esc(t("statAccess"))}</span></div>
          </div>
        </div>

        <button type="button" class="cinema-poster-btn" data-play-slug="${esc(feat.slug)}" data-play-track="${primaryTrack}" aria-label="${esc(meta.title)}">
          <img src="../${esc(feat.image)}" alt="${esc(meta.title)}" width="1280" height="720" />
          <span class="cinema-play-badge">${bigPlaySvg}</span>
          <span class="cinema-poster-caption">${esc(meta.duration)} · 4K UHD</span>
        </button>
      </div>
    `;

    heroEl.querySelectorAll("[data-play-slug]").forEach((btn) => {
      btn.addEventListener("click", () => openModal(btn.dataset.playSlug, btn.dataset.playTrack));
    });
  }

  function renderFilterCounts() {
    if (!state.catalog) return;
    const total = state.catalog.shorts.length * 2;
    const perLang = state.catalog.shorts.length;
    document.querySelectorAll("#shortsFilterBar .filter-chip").forEach((chip) => {
      const f = chip.dataset.edition;
      if (f === "all") chip.textContent = `${t("filterAll")} (${total})`;
      if (f === "es") chip.textContent = `${t("filterEs")} (${perLang})`;
      if (f === "en") chip.textContent = `${t("filterEn")} (${perLang})`;
      chip.classList.toggle("is-active", f === state.editionFilter);
    });
  }

  function renderGrid() {
    if (!state.catalog) return;
    renderFilterCounts();

    const cards = [];
    state.catalog.shorts.forEach((shortItem) => {
      ["es", "en"].forEach((edLang) => {
        if (state.editionFilter !== "all" && state.editionFilter !== edLang) return;
        const ed = shortItem[edLang];
        const comicUrl = edLang === "es" ? shortItem.links.comicEs : shortItem.links.comicEn;
        const ytUrl = `https://youtu.be/${ed.youtubeId}`;
        const pillCls = edLang === "es" ? "lang-pill is-es" : "lang-pill is-en";
        const pillLbl = edLang === "es" ? t("badgeEs") : t("badgeEn");
        const tagsHtml = (ed.tags || []).map((tg) => `<span class="tag">${esc(tg)}</span>`).join("");

        cards.push(`
          <article class="short-card">
            <button type="button" class="short-thumb-btn" data-play-slug="${esc(shortItem.slug)}" data-play-track="${edLang}" aria-label="${esc(ed.title)}">
              <img src="../${esc(shortItem.image)}" alt="${esc(ed.title)}" loading="lazy" width="1280" height="720" />
              <span class="cinema-play-badge compact">${playSvg}</span>
              <span class="duration-badge">${esc(ed.duration)}</span>
            </button>
            <div class="short-card-body">
              <div>
                <div class="post-meta-row">
                  <div class="badge-group">
                    <span class="${pillCls}">${esc(pillLbl)}</span>
                    <span class="cat-badge cat-cortos">${esc(shortItem.resolution)}</span>
                  </div>
                  <time datetime="${esc(shortItem.date)}">${esc(formatDisplayDate(shortItem.date))}</time>
                </div>
                <h3 class="news-card-title">${esc(ed.title)}</h3>
                <p class="short-sub">${esc(ed.subtitle)}</p>
                <p class="news-card-sum">${esc(ed.synopsis)}</p>
                <div class="tag-row">${tagsHtml}</div>
              </div>
              <div class="short-actions">
                <button type="button" class="btn btn-primary short-watch-btn" data-play-slug="${esc(shortItem.slug)}" data-play-track="${edLang}">
                  ${playSvg} ${esc(t("watchHere"))}
                </button>
                <div class="card-links">
                  <a href="${esc(ytUrl)}" target="_blank" rel="noopener noreferrer">${esc(t("openYoutube"))} ↗</a>
                  ${comicUrl ? `<a href="${esc(comicUrl)}">${esc(t("readComic"))} →</a>` : ""}
                  ${shortItem.links.post ? `<a href="${esc(shortItem.links.post)}">${esc(t("readDispatch"))} →</a>` : ""}
                  ${shortItem.links.nexus ? `<a href="${esc(shortItem.links.nexus)}" target="_blank" rel="noopener noreferrer">${esc(t("nexusMod"))} ↗</a>` : ""}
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

    gridEl.querySelectorAll("[data-play-slug]").forEach((btn) => {
      btn.addEventListener("click", () => openModal(btn.dataset.playSlug, btn.dataset.playTrack));
    });
  }

  function renderModal() {
    if (!state.modal.open || !state.catalog) return;
    const shortItem = state.catalog.shorts.find((s) => s.slug === state.modal.slug);
    if (!shortItem) return;

    const track = state.modal.track;
    const isTrailer = track === "trailer";
    const meta = isTrailer ? shortItem[state.lang] : shortItem[track];
    const ytId = isTrailer ? shortItem.trailer.youtubeId : shortItem[track].youtubeId;
    const ytHref = `https://youtu.be/${ytId}`;
    const comicHref = (track === "es" || (isTrailer && state.lang === "es"))
      ? shortItem.links.comicEs
      : shortItem.links.comicEn;

    $("modalIssue").textContent = `SHORT #${shortItem.issueNumber} · ${shortItem.resolution}`;
    $("modalTitle").textContent = meta.title;
    $("modalYtLink").href = ytHref;
    $("modalYtLink").textContent = `${t("openYoutube")} ↗`;
    $("modalComicLink").href = comicHref;
    $("modalComicLink").textContent = `${t("readComic")} →`;
    $("modalCloseLabel").textContent = t("modalClose");

    const iframe = $("modalIframe");
    const targetSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0`;
    if (iframe.dataset.loadedId !== ytId) {
      iframe.src = targetSrc;
      iframe.dataset.loadedId = ytId;
      iframe.title = meta.title;
    }

    document.querySelectorAll(".cinema-seg-btn").forEach((btn) => {
      const tr = btn.dataset.track;
      if (tr === "es") btn.textContent = t("modalSwitchEs");
      if (tr === "en") btn.textContent = t("modalSwitchEn");
      if (tr === "trailer") btn.textContent = t("modalSwitchTrailer");
      btn.classList.toggle("is-active", tr === track);
    });
  }

  function openModal(slug, track = "es") {
    if (!state.catalog) return;
    const valid = state.catalog.shorts.find((s) => s.slug === slug);
    if (!valid) return;
    state.modal.open = true;
    state.modal.slug = slug;
    state.modal.track = ["es", "en", "trailer"].includes(track) ? track : "es";
    modalEl.hidden = false;
    document.body.classList.add("modal-open");
    renderModal();
    const targetHash = `#watch/${slug}/${state.modal.track}`;
    if (window.location.hash !== targetHash) {
      history.replaceState(null, "", targetHash);
    }
  }

  function closeModal() {
    state.modal.open = false;
    modalEl.hidden = true;
    document.body.classList.remove("modal-open");
    const iframe = $("modalIframe");
    if (iframe) {
      iframe.src = "about:blank";
      delete iframe.dataset.loadedId;
    }
    if (window.location.hash.startsWith("#watch/")) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }

  function handleHashRoute() {
    const m = (window.location.hash || "").match(/^#watch\/([^/]+)\/(es|en|trailer)$/);
    if (m) openModal(m[1], m[2]);
  }

  function bindEvents() {
    document.querySelectorAll("#shortsFilterBar .filter-chip").forEach((chip) => {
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
        if (state.modal.open) renderModal();
      });
    });

    document.querySelectorAll(".cinema-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state.modal.open) return;
        state.modal.track = btn.dataset.track;
        renderModal();
        history.replaceState(null, "", `#watch/${state.modal.slug}/${state.modal.track}`);
      });
    });

    $("modalCloseBtn")?.addEventListener("click", closeModal);
    modalEl.addEventListener("click", (e) => {
      if (e.target === modalEl) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (state.modal.open && e.key === "Escape") closeModal();
    });
    window.addEventListener("hashchange", handleHashRoute);
  }

  async function init() {
    try {
      const res = await fetch("../data/shorts.json", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load shorts.json");
      state.catalog = await res.json();
      renderHero();
      renderGrid();
      bindEvents();
      handleHashRoute();
    } catch {
      heroEl.innerHTML = `<p class="inline-status is-error">${esc(t("loadErr"))}</p>`;
    }
  }

  init();
})();
