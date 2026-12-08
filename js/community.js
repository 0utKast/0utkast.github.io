(() => {
  const root = document.getElementById("forumRoot");
  if (!root) return;

  const SECTIONS = [
    {
      id: "general",
      es: "General",
      en: "General",
      descEs: "Charla abierta sobre mods, cómics, cortos 4K, IA local y propuestas para La Central.",
      descEn: "Open discussion about mods, comics, 4K shorts, local AI, and ideas for the hub.",
    },
  ];

  const I18N = {
    es: {
      pendingSetup: "El foro de comunidad en Cloudflare está preparado y se activará en cuanto se conecte el Worker.",
      searchPlaceholder: "Buscar hilos en General...",
      sortRecent: "Actividad reciente",
      sortTop: "Más votados",
      newThreadBtn: "+ Nuevo hilo",
      cancelThreadBtn: "Cancelar",
      titleLabel: "Título del hilo",
      titlePlaceholder: "Ej. Duda sobre instalación o sugerencia de proyecto...",
      nickLabel: "Tu apodo",
      nickPlaceholder: "Ej. Runner_2077",
      bodyLabel: "Mensaje",
      bodyPlaceholder: "Comparte tu pregunta, idea o comentario con la comunidad...",
      publishThread: "Publicar hilo",
      publishing: "Publicando...",
      loading: "Cargando hilos...",
      emptyThreads: "Todavía no hay hilos en General. ¡Abre el primer tema!",
      loadErr: "No se pudo conectar con el servidor del foro.",
      repliesCount: "respuestas",
      replyCountOne: "1 respuesta",
      pinned: "Fijado",
      locked: "Cerrado",
      authorBadge: "0utKast",
      backToList: "← Volver al foro General",
      repliesHeading: "Respuestas",
      noReplies: "Aún no hay respuestas en este hilo.",
      replyLabel: "Añadir respuesta",
      replyPlaceholder: "Escribe tu respuesta...",
      replyBtn: "Publicar respuesta",
      threadLockedMsg: "Este hilo está cerrado y no admite nuevas respuestas.",
      modBtn: "Moderación",
      modActive: "Modo moderador activo",
      modPrompt: "Introduce el token de moderador de Cloudflare (dejar vacío para salir):",
      pinBtn: "Fijar",
      unpinBtn: "Desfijar",
      lockBtn: "Cerrar",
      unlockBtn: "Reabrir",
      hideBtn: "Ocultar",
      confirmHide: "¿Ocultar este elemento del foro?",
      threadCreated: "Hilo publicado en General.",
      replyCreated: "Respuesta publicada.",
    },
    en: {
      pendingSetup: "The Cloudflare community forum is ready and will go live as soon as the Worker URL is connected.",
      searchPlaceholder: "Search threads in General...",
      sortRecent: "Recent activity",
      sortTop: "Top voted",
      newThreadBtn: "+ New thread",
      cancelThreadBtn: "Cancel",
      titleLabel: "Thread title",
      titlePlaceholder: "e.g. Question, mod feedback, or project idea...",
      nickLabel: "Nickname",
      nickPlaceholder: "e.g. Runner_2077",
      bodyLabel: "Message",
      bodyPlaceholder: "Share your question, idea, or feedback with the community...",
      publishThread: "Post thread",
      publishing: "Posting...",
      loading: "Loading threads...",
      emptyThreads: "No threads in General yet. Start the first topic!",
      loadErr: "Could not reach the forum backend.",
      repliesCount: "replies",
      replyCountOne: "1 reply",
      pinned: "Pinned",
      locked: "Locked",
      authorBadge: "0utKast",
      backToList: "← Back to General forum",
      repliesHeading: "Replies",
      noReplies: "No replies yet in this thread.",
      replyLabel: "Add a reply",
      replyPlaceholder: "Write your reply...",
      replyBtn: "Post reply",
      threadLockedMsg: "This thread is locked and no longer accepts replies.",
      modBtn: "Moderation",
      modActive: "Moderator mode active",
      modPrompt: "Enter Cloudflare moderator token (leave empty to sign out):",
      pinBtn: "Pin",
      unpinBtn: "Unpin",
      lockBtn: "Lock",
      unlockBtn: "Unlock",
      hideBtn: "Hide",
      confirmHide: "Hide this forum item?",
      threadCreated: "Thread published in General.",
      replyCreated: "Reply published.",
    },
  };

  const state = {
    lang: localStorage.getItem("outkast_lang") === "en" ? "en" : "es",
    section: SECTIONS[0].id,
    sort: "recent",
    query: "",
    threads: [],
    activeThreadId: parseHashThreadId(),
    activeThread: null,
    activeReplies: [],
    composerOpen: false,
    loading: false,
    statusMsg: "",
    statusErr: false,
    formStartedAt: Date.now(),
    adminToken: sessionStorage.getItem("outkast_admin_token") || "",
  };

  function parseHashThreadId() {
    const m = (window.location.hash || "").match(/^#thread-(\d+)$/);
    return m ? Number(m[1]) : null;
  }

  function t(k) {
    return (I18N[state.lang] && I18N[state.lang][k]) || k;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatBody(str) {
    return esc(str).replace(/\n/g, "<br />");
  }

  const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function formatDate(iso) {
    const raw = String(iso || "").trim();
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}:\d{2}))?/);
    if (!m) return raw.replace("T", " ").slice(0, 16);
    const yyyy = m[1];
    const mm = Number(m[2]);
    const dd = Number(m[3]);
    const hm = m[4] || "";
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return raw.replace("T", " ").slice(0, 16);
    if (state.lang === "en") {
      const base = `${EN_MONTHS[mm - 1]} ${dd}, ${yyyy}`;
      return hm ? `${base} · ${hm}` : base;
    }
    const base = `${String(dd).padStart(2, "0")}/${String(mm).padStart(2, "0")}/${yyyy}`;
    return hm ? `${base} ${hm}` : base;
  }

  function getApiBase() {
    return typeof window.getOutkastApiBase === "function" ? window.getOutkastApiBase() : "";
  }

  function renderThreadList() {
    const sec = SECTIONS[0];
    const sectionDesc = state.lang === "es" ? sec.descEs : sec.descEn;
    const savedNick = localStorage.getItem("outkast_nick") || "";
    const statusHtml = state.statusMsg
      ? `<p class="inline-status ${state.statusErr ? "is-error" : "is-ok"}">${esc(state.statusMsg)}</p>`
      : "";

    const composerHtml = state.composerOpen
      ? `
        <form class="forum-composer" id="newThreadForm" novalidate>
          <div class="form-row-grid">
            <div class="field-group">
              <label for="threadTitle">${esc(t("titleLabel"))}</label>
              <input type="text" id="threadTitle" name="title" minlength="4" maxlength="140" required
                placeholder="${esc(t("titlePlaceholder"))}" />
            </div>
            <div class="field-group">
              <label for="threadAuthor">${esc(t("nickLabel"))}</label>
              <input type="text" id="threadAuthor" name="author_name" minlength="2" maxlength="40" required
                value="${esc(savedNick)}" placeholder="${esc(t("nickPlaceholder"))}" />
            </div>
          </div>
          <div class="hp-field" aria-hidden="true">
            <label for="threadWebsite">Website</label>
            <input type="text" id="threadWebsite" name="website" tabindex="-1" autocomplete="off" />
          </div>
          <div class="field-group">
            <label for="threadBody">${esc(t("bodyLabel"))}</label>
            <textarea id="threadBody" name="body" rows="4" minlength="5" maxlength="4000" required
              placeholder="${esc(t("bodyPlaceholder"))}"></textarea>
          </div>
          <div class="form-foot">
            <span class="char-counter" id="threadCounter">0 / 4000</span>
            <button type="submit" class="btn btn-primary" id="publishThreadBtn">${esc(t("publishThread"))}</button>
          </div>
          ${statusHtml}
        </form>
      `
      : statusHtml;

    let listHtml = "";
    if (state.loading) {
      listHtml = `<p class="inline-status">${esc(t("loading"))}</p>`;
    } else if (!state.threads.length) {
      listHtml = `<p class="inline-status">${esc(t("emptyThreads"))}</p>`;
    } else {
      listHtml = `<div class="thread-list">${state.threads
        .map((th) => {
          const repliesNum = Number(th.reply_count || 0);
          const repliesTxt = repliesNum === 1 ? t("replyCountOne") : `${repliesNum} ${t("repliesCount")}`;
          const pills = [
            Number(th.is_pinned) === 1 ? `<span class="thread-pill is-pinned">${esc(t("pinned"))}</span>` : "",
            Number(th.is_locked) === 1 ? `<span class="thread-pill is-locked">${esc(t("locked"))}</span>` : "",
            Number(th.is_admin) === 1 ? `<span class="comment-author-badge">${esc(t("authorBadge"))}</span>` : "",
          ].join("");

          return `
            <article class="thread-row">
              <button type="button" class="vote-btn" data-vote-id="${th.id}" aria-label="Upvote">
                <span aria-hidden="true">▲</span>
                <span>${Number(th.upvotes || 0)}</span>
              </button>
              <div class="thread-row-main">
                <div class="thread-meta">
                  <span class="cat-badge">${esc(state.lang === "es" ? sec.es : sec.en)}</span>
                  ${pills}
                  <span>${esc(th.author_name)}</span>
                  <time datetime="${esc(th.last_activity_at)}">${esc(formatDate(th.last_activity_at))}</time>
                </div>
                <h2 class="thread-row-title"><a href="#thread-${th.id}" data-open-id="${th.id}">${esc(th.title)}</a></h2>
                <p class="thread-row-excerpt">${esc(th.body.slice(0, 180))}${th.body.length > 180 ? "..." : ""}</p>
                <div class="thread-row-foot">
                  <a href="#thread-${th.id}" data-open-id="${th.id}">${esc(repliesTxt)} →</a>
                </div>
              </div>
            </article>
          `;
        })
        .join("")}</div>`;
    }

    root.innerHTML = `
      <div class="forum-section-bar">
        <div class="forum-section-tabs">
          <button type="button" class="filter-chip is-active">${esc(state.lang === "es" ? sec.es : sec.en)}</button>
          <span class="forum-section-desc">${esc(sectionDesc)}</span>
        </div>
        <button type="button" class="mod-toggle-btn ${state.adminToken ? "is-active" : ""}" id="forumModBtn">
          ${esc(state.adminToken ? t("modActive") : t("modBtn"))}
        </button>
      </div>

      <div class="forum-toolbar">
        <div class="subportal-search">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="search" id="forumSearchInput" value="${esc(state.query)}" placeholder="${esc(t("searchPlaceholder"))}" />
        </div>

        <div class="forum-toolbar-actions">
          <button type="button" class="filter-chip ${state.sort === "recent" ? "is-active" : ""}" data-sort="recent">${esc(t("sortRecent"))}</button>
          <button type="button" class="filter-chip ${state.sort === "top" ? "is-active" : ""}" data-sort="top">${esc(t("sortTop"))}</button>
          <button type="button" class="btn btn-primary" id="toggleComposerBtn">
            ${esc(state.composerOpen ? t("cancelThreadBtn") : t("newThreadBtn"))}
          </button>
        </div>
      </div>

      ${composerHtml}
      ${listHtml}
    `;

    bindListEvents();
  }

  function renderThreadDetail() {
    const th = state.activeThread;
    if (state.loading) {
      root.innerHTML = `<p class="inline-status">${esc(t("loading"))}</p>`;
      return;
    }
    if (!th) {
      root.innerHTML = `
        <a href="#" class="back-link" id="backToForumBtn">${esc(t("backToList"))}</a>
        <p class="inline-status is-error">${esc(state.statusMsg || t("loadErr"))}</p>
      `;
      document.getElementById("backToForumBtn")?.addEventListener("click", (e) => {
        e.preventDefault();
        navigateToList();
      });
      return;
    }

    const pills = [
      Number(th.is_pinned) === 1 ? `<span class="thread-pill is-pinned">${esc(t("pinned"))}</span>` : "",
      Number(th.is_locked) === 1 ? `<span class="thread-pill is-locked">${esc(t("locked"))}</span>` : "",
      Number(th.is_admin) === 1 ? `<span class="comment-author-badge">${esc(t("authorBadge"))}</span>` : "",
    ].join("");

    const adminActions = state.adminToken
      ? `<div class="admin-actions">
           <button type="button" class="text-action-btn" id="adminPinBtn">${esc(Number(th.is_pinned) === 1 ? t("unpinBtn") : t("pinBtn"))}</button>
           <button type="button" class="text-action-btn" id="adminLockBtn">${esc(Number(th.is_locked) === 1 ? t("unlockBtn") : t("lockBtn"))}</button>
           <button type="button" class="text-action-btn is-danger" id="adminHideThreadBtn">${esc(t("hideBtn"))}</button>
         </div>`
      : "";

    const repliesHtml = state.activeReplies.length
      ? state.activeReplies
          .map(
            (r) => `
          <article class="reply-card">
            <div class="comment-meta">
              <div class="comment-author-wrap">
                <strong>${esc(r.author_name)}</strong>
                ${Number(r.is_admin) === 1 ? `<span class="comment-author-badge">${esc(t("authorBadge"))}</span>` : ""}
              </div>
              <time datetime="${esc(r.created_at)}">${esc(formatDate(r.created_at))}</time>
            </div>
            <p class="comment-body">${formatBody(r.body)}</p>
            ${
              state.adminToken
                ? `<div class="comment-actions"><button type="button" class="text-action-btn is-danger" data-hide-reply="${r.id}">${esc(t("hideBtn"))}</button></div>`
                : ""
            }
          </article>`
          )
          .join("")
      : `<p class="inline-status">${esc(t("noReplies"))}</p>`;

    const savedNick = localStorage.getItem("outkast_nick") || "";
    const statusHtml = state.statusMsg
      ? `<p class="inline-status ${state.statusErr ? "is-error" : "is-ok"}">${esc(state.statusMsg)}</p>`
      : "";

    const replyFormHtml =
      Number(th.is_locked) === 1
        ? `<p class="inline-status">${esc(t("threadLockedMsg"))}</p>`
        : `
          <form class="comment-form" id="replyForm" novalidate>
            <div class="form-row-grid">
              <div class="field-group">
                <label for="replyAuthor">${esc(t("nickLabel"))}</label>
                <input type="text" id="replyAuthor" name="author_name" minlength="2" maxlength="40" required
                  value="${esc(savedNick)}" placeholder="${esc(t("nickPlaceholder"))}" />
              </div>
            </div>
            <div class="hp-field" aria-hidden="true">
              <label for="replyWebsite">Website</label>
              <input type="text" id="replyWebsite" name="website" tabindex="-1" autocomplete="off" />
            </div>
            <div class="field-group">
              <label for="replyBody">${esc(t("replyLabel"))}</label>
              <textarea id="replyBody" name="body" rows="3" minlength="3" maxlength="2000" required
                placeholder="${esc(t("replyPlaceholder"))}"></textarea>
            </div>
            <div class="form-foot">
              <span class="char-counter" id="replyCounter">0 / 2000</span>
              <button type="submit" class="btn btn-primary" id="replySubmitBtn">${esc(t("replyBtn"))}</button>
            </div>
            ${statusHtml}
          </form>
        `;

    root.innerHTML = `
      <div class="forum-section-bar">
        <a href="#" class="back-link" id="backToForumBtn">${esc(t("backToList"))}</a>
        <button type="button" class="mod-toggle-btn ${state.adminToken ? "is-active" : ""}" id="forumModBtn">
          ${esc(state.adminToken ? t("modActive") : t("modBtn"))}
        </button>
      </div>

      <article class="thread-detail-card">
        <div class="thread-detail-head">
          <button type="button" class="vote-btn" data-vote-id="${th.id}" aria-label="Upvote">
            <span aria-hidden="true">▲</span>
            <span>${Number(th.upvotes || 0)}</span>
          </button>
          <div>
            <div class="thread-meta">
              <span class="cat-badge">${esc(state.lang === "es" ? SECTIONS[0].es : SECTIONS[0].en)}</span>
              ${pills}
              <span>${esc(th.author_name)}</span>
              <time datetime="${esc(th.created_at)}">${esc(formatDate(th.created_at))}</time>
            </div>
            <h2 class="thread-detail-title">${esc(th.title)}</h2>
          </div>
        </div>
        <div class="thread-detail-body">${formatBody(th.body)}</div>
        ${adminActions}
      </article>

      <section class="thread-replies-box">
        <h3 class="replies-heading">${esc(t("repliesHeading"))} (${state.activeReplies.length})</h3>
        ${replyFormHtml}
        <div class="reply-list">${repliesHtml}</div>
      </section>
    `;

    bindDetailEvents(th);
  }

  function render() {
    if (!getApiBase()) {
      root.innerHTML = `<p class="inline-status">${esc(t("pendingSetup"))}</p>`;
      return;
    }
    if (state.activeThreadId) {
      renderThreadDetail();
    } else {
      renderThreadList();
    }
  }

  function bindListEvents() {
    document.getElementById("forumModBtn")?.addEventListener("click", promptModToken);

    document.getElementById("toggleComposerBtn")?.addEventListener("click", () => {
      state.composerOpen = !state.composerOpen;
      state.statusMsg = "";
      state.formStartedAt = Date.now();
      render();
    });

    document.querySelectorAll("[data-sort]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.sort = btn.dataset.sort;
        await loadThreads();
      });
    });

    let searchTimer;
    document.getElementById("forumSearchInput")?.addEventListener("input", (e) => {
      state.query = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadThreads(), 220);
    });

    document.querySelectorAll("[data-vote-id]").forEach((btn) => {
      btn.addEventListener("click", () => upvoteThread(Number(btn.dataset.voteId)));
    });

    document.querySelectorAll("[data-open-id]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        navigateToThread(Number(link.dataset.openId));
      });
    });

    const bodyEl = document.getElementById("threadBody");
    const counterEl = document.getElementById("threadCounter");
    if (bodyEl && counterEl) {
      bodyEl.addEventListener("input", () => {
        counterEl.textContent = `${bodyEl.value.length} / 4000`;
      });
    }

    document.getElementById("newThreadForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const apiBase = getApiBase();
      const title = (document.getElementById("threadTitle")?.value || "").trim();
      const authorName = (document.getElementById("threadAuthor")?.value || "").trim();
      const body = (document.getElementById("threadBody")?.value || "").trim();
      const website = (document.getElementById("threadWebsite")?.value || "").trim();
      const submitBtn = document.getElementById("publishThreadBtn");

      if (title.length < 4 || authorName.length < 2 || body.length < 5) {
        state.statusMsg = state.lang === "es"
          ? "Completa título (mín. 4), apodo (mín. 2) y mensaje (mín. 5)."
          : "Complete title (min 4), nickname (min 2), and message (min 5).";
        state.statusErr = true;
        render();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = t("publishing");
      }

      const headers = { "Content-Type": "application/json" };
      if (state.adminToken) headers["X-Admin-Token"] = state.adminToken;

      try {
        const res = await fetch(`${apiBase}/api/forum/threads`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            category: state.section,
            title,
            author_name: authorName,
            body,
            website,
            elapsed_ms: Date.now() - state.formStartedAt,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          state.statusMsg = data.error || t("loadErr");
          state.statusErr = true;
          render();
          return;
        }
        localStorage.setItem("outkast_nick", authorName);
        state.composerOpen = false;
        state.statusMsg = t("threadCreated");
        state.statusErr = false;
        state.formStartedAt = Date.now();
        await loadThreads();
      } catch {
        state.statusMsg = t("loadErr");
        state.statusErr = true;
        render();
      }
    });
  }

  function bindDetailEvents(th) {
    document.getElementById("forumModBtn")?.addEventListener("click", promptModToken);
    document.getElementById("backToForumBtn")?.addEventListener("click", (e) => {
      e.preventDefault();
      navigateToList();
    });
    document.querySelectorAll("[data-vote-id]").forEach((btn) => {
      btn.addEventListener("click", () => upvoteThread(Number(btn.dataset.voteId)));
    });

    const bodyEl = document.getElementById("replyBody");
    const counterEl = document.getElementById("replyCounter");
    if (bodyEl && counterEl) {
      bodyEl.addEventListener("input", () => {
        counterEl.textContent = `${bodyEl.value.length} / 2000`;
      });
    }

    document.getElementById("adminPinBtn")?.addEventListener("click", async () => {
      await patchThreadAdmin(th.id, { is_pinned: Number(th.is_pinned) !== 1 });
    });
    document.getElementById("adminLockBtn")?.addEventListener("click", async () => {
      await patchThreadAdmin(th.id, { is_locked: Number(th.is_locked) !== 1 });
    });
    document.getElementById("adminHideThreadBtn")?.addEventListener("click", async () => {
      if (!window.confirm(t("confirmHide"))) return;
      const res = await fetch(`${getApiBase()}/api/admin/threads/${th.id}`, {
        method: "DELETE",
        headers: { "X-Admin-Token": state.adminToken },
      });
      if (res.ok) navigateToList();
    });

    document.querySelectorAll("[data-hide-reply]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!window.confirm(t("confirmHide"))) return;
        const rid = Number(btn.dataset.hideReply);
        const res = await fetch(`${getApiBase()}/api/admin/replies/${rid}`, {
          method: "DELETE",
          headers: { "X-Admin-Token": state.adminToken },
        });
        if (res.ok) await loadThreadDetail(th.id);
      });
    });

    document.getElementById("replyForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const apiBase = getApiBase();
      const authorName = (document.getElementById("replyAuthor")?.value || "").trim();
      const body = (document.getElementById("replyBody")?.value || "").trim();
      const website = (document.getElementById("replyWebsite")?.value || "").trim();
      const submitBtn = document.getElementById("replySubmitBtn");

      if (authorName.length < 2 || body.length < 3) {
        state.statusMsg = state.lang === "es"
          ? "Escribe apodo (mín. 2) y respuesta (mín. 3)."
          : "Enter nickname (min 2) and reply (min 3).";
        state.statusErr = true;
        render();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = t("publishing");
      }

      const headers = { "Content-Type": "application/json" };
      if (state.adminToken) headers["X-Admin-Token"] = state.adminToken;

      try {
        const res = await fetch(`${apiBase}/api/forum/threads/${th.id}/replies`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            author_name: authorName,
            body,
            website,
            elapsed_ms: Date.now() - state.formStartedAt,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          state.statusMsg = data.error || t("loadErr");
          state.statusErr = true;
          render();
          return;
        }
        localStorage.setItem("outkast_nick", authorName);
        state.statusMsg = t("replyCreated");
        state.statusErr = false;
        state.formStartedAt = Date.now();
        await loadThreadDetail(th.id);
      } catch {
        state.statusMsg = t("loadErr");
        state.statusErr = true;
        render();
      }
    });
  }

  function promptModToken() {
    const tok = window.prompt(t("modPrompt"), state.adminToken);
    if (tok === null) return;
    state.adminToken = tok.trim();
    if (state.adminToken) {
      sessionStorage.setItem("outkast_admin_token", state.adminToken);
    } else {
      sessionStorage.removeItem("outkast_admin_token");
    }
    render();
  }

  async function patchThreadAdmin(id, body) {
    const res = await fetch(`${getApiBase()}/api/admin/threads/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Token": state.adminToken,
      },
      body: JSON.stringify(body),
    });
    if (res.ok) await loadThreadDetail(id);
  }

  async function upvoteThread(id) {
    const apiBase = getApiBase();
    if (!apiBase) return;
    try {
      const res = await fetch(`${apiBase}/api/forum/threads/${id}/upvote`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.thread) {
        if (state.activeThread && state.activeThread.id === id) {
          state.activeThread.upvotes = data.thread.upvotes;
        }
        state.threads.forEach((th) => {
          if (th.id === id) th.upvotes = data.thread.upvotes;
        });
        render();
      }
    } catch {
      // ignore transient error
    }
  }

  async function loadThreads() {
    const apiBase = getApiBase();
    if (!apiBase) {
      render();
      return;
    }
    state.loading = true;
    render();
    try {
      const url = `${apiBase}/api/forum/threads?category=${encodeURIComponent(state.section)}&sort=${encodeURIComponent(state.sort)}&q=${encodeURIComponent(state.query)}`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "API error");
      state.threads = data.threads || [];
    } catch {
      state.statusMsg = t("loadErr");
      state.statusErr = true;
    } finally {
      state.loading = false;
      render();
    }
  }

  async function loadThreadDetail(id) {
    const apiBase = getApiBase();
    if (!apiBase) {
      render();
      return;
    }
    state.loading = true;
    render();
    try {
      const res = await fetch(`${apiBase}/api/forum/threads/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Not found");
      state.activeThread = data.thread;
      state.activeReplies = data.replies || [];
    } catch {
      state.activeThread = null;
      state.activeReplies = [];
      state.statusMsg = t("loadErr");
      state.statusErr = true;
    } finally {
      state.loading = false;
      render();
    }
  }

  function navigateToThread(id) {
    state.activeThreadId = id;
    state.statusMsg = "";
    state.formStartedAt = Date.now();
    window.location.hash = `thread-${id}`;
    loadThreadDetail(id);
  }

  function navigateToList() {
    state.activeThreadId = null;
    state.activeThread = null;
    state.activeReplies = [];
    state.statusMsg = "";
    state.formStartedAt = Date.now();
    if (window.location.hash) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    loadThreads();
  }

  window.addEventListener("hashchange", () => {
    const id = parseHashThreadId();
    if (id) {
      state.activeThreadId = id;
      loadThreadDetail(id);
    } else {
      state.activeThreadId = null;
      loadThreads();
    }
  });

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.lang = btn.dataset.lang === "en" ? "en" : "es";
      render();
    });
  });

  if (state.activeThreadId) {
    loadThreadDetail(state.activeThreadId);
  } else {
    loadThreads();
  }
})();
