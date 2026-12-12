(() => {
  const listEl = document.getElementById("dispatchesList");
  const pagEl = document.getElementById("dispatchesPagination");
  if (!listEl || !pagEl) return;

  const I18N = {
    es: {
      searchPlaceholder: "Buscar despachos...",
      perPageLabel: "Por página",
      showingRange: (from, to, total) =>
        `Mostrando ${from}–${to} de ${total} ${total === 1 ? "despacho" : "despachos"}`,
      zeroCount: "0 despachos",
      empty: "No hay despachos para ese filtro.",
      loadErr: "No se pudo cargar la lista de despachos en este momento.",
      highlightBadgePrefix: "Destacada",
      readFull: "Leer noticia",
      readSummary: "Leer resumen",
      openSource: "Fuente",
      curatorNoteLbl: "Nota de 0utKast",
      prevPage: "← Anterior",
      nextPage: "Siguiente →",
      pageAria: (n) => `Página ${n}`,
      paginationAria: "Paginación de despachos",
    },
    en: {
      searchPlaceholder: "Search dispatches...",
      perPageLabel: "Per page",
      showingRange: (from, to, total) =>
        `Showing ${from}–${to} of ${total} ${total === 1 ? "dispatch" : "dispatches"}`,
      zeroCount: "0 dispatches",
      empty: "No dispatches match this filter.",
      loadErr: "Could not load the dispatches archive right now.",
      highlightBadgePrefix: "Highlight",
      readFull: "Read dispatch",
      readSummary: "Read summary",
      openSource: "Source",
      curatorNoteLbl: "0utKast's Note",
      prevPage: "← Previous",
      nextPage: "Next →",
      pageAria: (n) => `Page ${n}`,
      paginationAria: "Dispatches pagination",
    },
  };

  const ALLOWED_CATS = new Set([
    "all",
    "mods",
    "comics",
    "cortos",
    "juegos",
    "libros",
    "ia-cursos",
    "herramientas",
    "destacadas",
  ]);
  const ALLOWED_PER_PAGE = new Set([10, 20, 50]);
  const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const savedLang = localStorage.getItem("outkast_lang");
  const initialLang = (savedLang === "es" || savedLang === "en")
    ? savedLang
    : ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");

  const state = {
    items: [],
    lang: initialLang,
    cat: "all",
    query: "",
    page: 1,
    perPage: 10,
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

  function relPath(p) {
    const raw = String(p || "").trim();
    if (!raw) return "";
    if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("../")) {
      return raw;
    }
    return `../${raw.replace(/^\/+/, "")}`;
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

  function readQueryParams() {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get("cat") || "all";
    if (ALLOWED_CATS.has(cat)) state.cat = cat;

    const q = params.get("q");
    if (q !== null) state.query = q;

    const per = Number(params.get("per"));
    if (ALLOWED_PER_PAGE.has(per)) state.perPage = per;

    const pg = Number(params.get("page"));
    if (Number.isInteger(pg) && pg >= 1) state.page = pg;
  }

  function syncUrl() {
    const params = new URLSearchParams();
    if (state.cat !== "all") params.set("cat", state.cat);
    const qTrim = state.query.trim();
    if (qTrim) params.set("q", qTrim);
    if (state.perPage !== 10) params.set("per", String(state.perPage));
    if (state.page > 1) params.set("page", String(state.page));

    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash || ""}`;
    try {
      window.history.replaceState(null, "", nextUrl);
    } catch (_) {
      /* ignore history restriction on file:// */
    }
  }

  function syncControlsFromState() {
    const inp = $("dispatchesSearchInput");
    if (inp) {
      inp.value = state.query;
      inp.placeholder = t("searchPlaceholder");
    }

    const perSel = $("dispatchesPerPage");
    if (perSel) perSel.value = String(state.perPage);

    const perLbl = $("dispatchesPerPageLabel");
    if (perLbl) perLbl.textContent = t("perPageLabel");

    pagEl.setAttribute("aria-label", t("paginationAria"));

    document.querySelectorAll("#dispatchesFilterBar .filter-chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.cat === state.cat);
    });
  }

  function getFilteredItems() {
    const q = state.query.trim().toLowerCase();
    return state.items.filter((item) => {
      if (state.cat === "destacadas" && !item.isHighlight) return false;
      if (state.cat !== "all" && state.cat !== "destacadas" && (item.isHighlight || item.category !== state.cat)) {
        return false;
      }
      if (!q) return true;
      const m = item[state.lang] || {};
      const hay = `${m.title || ""} ${m.summary || ""} ${m.note || ""} ${item.source || ""} ${(m.tags || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function buildPageNumbers(current, total) {
    if (total <= 7) {
      return Array.from({ length: total }, (_, idx) => idx + 1);
    }
    const pages = Array.from(
      new Set([1, current - 1, current, current + 1, total].filter((n) => n >= 1 && n <= total))
    ).sort((a, b) => a - b);

    const out = [];
    for (let i = 0; i < pages.length; i += 1) {
      const n = pages[i];
      if (i > 0) {
        const prev = pages[i - 1];
        if (n - prev === 2) {
          out.push(prev + 1);
        } else if (n - prev > 2) {
          out.push("...");
        }
      }
      out.push(n);
    }
    return out;
  }

  function renderPagination(totalPages) {
    if (totalPages <= 1) {
      pagEl.hidden = true;
      pagEl.innerHTML = "";
      return;
    }
    pagEl.hidden = false;

    const items = buildPageNumbers(state.page, totalPages);
    const prevDisabled = state.page <= 1 ? " disabled" : "";
    const nextDisabled = state.page >= totalPages ? " disabled" : "";

    const btns = [
      `<button type="button" class="page-btn page-nav" data-page="${state.page - 1}"${prevDisabled}>${esc(t("prevPage"))}</button>`,
    ];

    items.forEach((entry) => {
      if (entry === "...") {
        btns.push('<span class="page-ellipsis" aria-hidden="true">…</span>');
      } else {
        const isCurrent = entry === state.page;
        const activeCls = isCurrent ? " is-active" : "";
        const ariaCurr = isCurrent ? ' aria-current="page"' : "";
        btns.push(
          `<button type="button" class="page-btn${activeCls}" data-page="${entry}" aria-label="${esc(t("pageAria")(entry))}"${ariaCurr}>${entry}</button>`
        );
      }
    });

    btns.push(
      `<button type="button" class="page-btn page-nav" data-page="${state.page + 1}"${nextDisabled}>${esc(t("nextPage"))}</button>`
    );

    pagEl.innerHTML = btns.join("");
  }

  function render() {
    const filtered = getFilteredItems();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / state.perPage));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;

    const countEl = $("dispatchesCount");
    const emptyEl = $("dispatchesEmpty");

    if (!total) {
      listEl.innerHTML = "";
      if (emptyEl) {
        emptyEl.hidden = false;
        emptyEl.textContent = t("empty");
      }
      if (countEl) countEl.textContent = t("zeroCount");
      renderPagination(0);
      return;
    }

    if (emptyEl) emptyEl.hidden = true;

    const startIdx = (state.page - 1) * state.perPage;
    const endIdx = Math.min(startIdx + state.perPage, total);
    const slice = filtered.slice(startIdx, endIdx);

    if (countEl) {
      countEl.textContent = t("showingRange")(startIdx + 1, endIdx, total);
    }

    const noteSvg = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path></svg>';

    listEl.innerHTML = slice.map((item) => {
      const m = item[state.lang] || {};
      const itemUrl = relPath(item.url);
      const imgSrc = relPath(item.image);
      const thumbHtml = imgSrc
        ? `<a class="dispatch-thumb" href="${esc(itemUrl)}"><img src="${esc(imgSrc)}" alt="${esc(m.title)}" loading="lazy" width="1280" height="720" /></a>`
        : "";
      const rowClasses = [
        "dispatch-row",
        imgSrc ? "" : "no-thumb",
        item.isHighlight ? "is-highlight-row" : "",
      ].filter(Boolean).join(" ");
      const tagsHtml = (m.tags || []).slice(0, 3).map((tg) => `<span class="tag">${esc(tg)}</span>`).join("");

      if (item.isHighlight) {
        const noteHtml = m.note
          ? `<div class="curator-note compact"><span class="curator-note-label">${noteSvg} ${esc(t("curatorNoteLbl"))}</span><p>${esc(m.note)}</p></div>`
          : "";
        return `
          <article class="${rowClasses}">
            ${thumbHtml}
            <div class="dispatch-main">
              <div>
                <div class="post-meta-row">
                  <span class="source-badge">${esc(t("highlightBadgePrefix"))} · ${esc(item.source)}</span>
                  <time datetime="${esc(item.date)}">${esc(formatDisplayDate(item.date))}</time>
                </div>
                <h2 class="dispatch-title"><a href="${esc(itemUrl)}">${esc(m.title)}</a></h2>
                <p class="dispatch-sum">${esc(m.summary)}</p>
                ${noteHtml}
                <div class="tag-row">${tagsHtml}</div>
              </div>
              <div class="card-links dispatch-foot">
                <a href="${esc(itemUrl)}">${esc(t("readSummary"))} →</a>
                <a href="${esc(item.source_url)}" target="_blank" rel="noopener noreferrer">${esc(t("openSource"))}: ${esc(item.source)} ↗</a>
              </div>
            </div>
          </article>
        `;
      }

      const firstExt = (item.links || [])[0];
      const rawExtUrl = firstExt ? ((state.lang === "en" && firstExt.url_en) ? firstExt.url_en : firstExt.url) : null;
      const extUrl = rawExtUrl ? relPath(rawExtUrl) : null;
      const extLbl = firstExt ? (state.lang === "es" ? firstExt.label_es : firstExt.label_en) : "";
      const sameSite = rawExtUrl && (rawExtUrl.startsWith("https://videotutoriales.com/") || rawExtUrl.startsWith("https://0utkast.github.io/") || (!rawExtUrl.startsWith("http://") && !rawExtUrl.startsWith("https://")));
      const extAttrs = extUrl && !sameSite ? ' target="_blank" rel="noopener noreferrer"' : "";

      return `
        <article class="${rowClasses}">
          ${thumbHtml}
          <div class="dispatch-main">
            <div>
              <div class="post-meta-row">
                <span class="cat-badge cat-${esc(item.category)}">${esc(item.categoryLabel[state.lang])}</span>
                <time datetime="${esc(item.date)}">${esc(formatDisplayDate(item.date))}</time>
              </div>
              <h2 class="dispatch-title"><a href="${esc(itemUrl)}">${esc(m.title)}</a></h2>
              <p class="dispatch-sum">${esc(m.summary)}</p>
              <div class="tag-row">${tagsHtml}</div>
            </div>
            <div class="card-links dispatch-foot">
              <a href="${esc(itemUrl)}">${esc(t("readFull"))} →</a>
              ${extUrl ? `<a href="${esc(extUrl)}"${extAttrs}>${esc(extLbl)} ↗</a>` : ""}
            </div>
          </div>
        </article>
      `;
    }).join("");

    renderPagination(totalPages);
  }

  function bindEvents() {
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.dataset.lang === "en" ? "en" : "es";
        syncControlsFromState();
        render();
      });
    });

    document.querySelectorAll("#dispatchesFilterBar .filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const cat = chip.dataset.cat || "all";
        state.cat = ALLOWED_CATS.has(cat) ? cat : "all";
        state.page = 1;
        syncControlsFromState();
        render();
        syncUrl();
      });
    });

    const inp = $("dispatchesSearchInput");
    if (inp) {
      inp.addEventListener("input", (e) => {
        state.query = e.target.value;
        state.page = 1;
        render();
        syncUrl();
      });
    }

    const perSel = $("dispatchesPerPage");
    if (perSel) {
      perSel.addEventListener("change", (e) => {
        const val = Number(e.target.value);
        state.perPage = ALLOWED_PER_PAGE.has(val) ? val : 10;
        state.page = 1;
        render();
        syncUrl();
      });
    }

    pagEl.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-page]");
      if (!btn || btn.disabled) return;
      const nextPage = Number(btn.dataset.page);
      if (!Number.isInteger(nextPage) || nextPage < 1 || nextPage === state.page) return;
      state.page = nextPage;
      render();
      syncUrl();
      const toolbar = $("dispatchesToolbar");
      if (toolbar) {
        const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        toolbar.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      }
    });
  }

  async function init() {
    readQueryParams();
    syncControlsFromState();

    const [newsRes, highlightsRes] = await Promise.all([
      fetch("../data/news.json", { cache: "no-store" }).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      }),
      fetch("../data/highlights.json", { cache: "no-store" }).then((r) => r.json()).catch(() => ({ highlights: [] })),
    ]);

    const own = (newsRes.posts || []).map((p) => ({ ...p, isHighlight: false }));
    const curated = (highlightsRes.highlights || []).map((h) => ({ ...h, isHighlight: true, category: "destacadas" }));
    state.items = own.concat(curated).sort((a, b) => {
      const ta = a.published_at || `${a.date}T00:00:00Z`;
      const tb = b.published_at || `${b.date}T00:00:00Z`;
      if (ta !== tb) return ta < tb ? 1 : -1;
      return a.slug < b.slug ? 1 : -1;
    });

    render();
    syncUrl();
    bindEvents();
  }

  init().catch((err) => {
    console.error("0utKast Dispatches archive failed:", err);
    listEl.innerHTML = `<p style="color:var(--text-dim)">${esc(t("loadErr"))}</p>`;
    pagEl.hidden = true;
  });
})();
