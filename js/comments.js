(() => {
  const container = document.getElementById("commentsSection");
  if (!container) return;

  const pageId = (container.dataset.pageId || "").trim();
  if (!pageId) return;

  const I18N = {
    es: {
      kicker: "DEBATE ABIERTO",
      title: "Comentarios",
      subtitle: "Deja tu mensaje sin registro previo. Respeta a la comunidad.",
      pendingSetup: "Comentarios en preparación: el backend en Cloudflare está listo para activarse próximamente.",
      loading: "Cargando comentarios...",
      empty: "Sé el primero en dejar un comentario en esta publicación.",
      loadErr: "No se pudieron cargar los comentarios en este momento.",
      nickLabel: "Tu apodo",
      nickPlaceholder: "Ej. V_NightCity",
      bodyLabel: "Comentario",
      bodyPlaceholder: "Escribe tu comentario o duda...",
      replyingTo: "Respondiendo a",
      cancelReply: "Cancelar",
      submit: "Publicar comentario",
      submitting: "Enviando...",
      replyBtn: "Responder",
      hideBtn: "Ocultar",
      authorBadge: "0utKast",
      sentOk: "Comentario publicado.",
      hiddenOk: "Comentario ocultado.",
      modBtn: "Moderación",
      modPrompt: "Introduce el token de moderador de Cloudflare (dejar vacío para salir):",
      modActive: "Modo moderador activo",
      confirmHide: "¿Ocultar este comentario?",
      countOne: "1 comentario",
      countMany: "{n} comentarios",
    },
    en: {
      kicker: "OPEN DISCUSSION",
      title: "Comments",
      subtitle: "Leave a message with no account required. Keep it constructive.",
      pendingSetup: "Comments coming soon: the Cloudflare backend is ready to be connected.",
      loading: "Loading comments...",
      empty: "Be the first to leave a comment on this dispatch.",
      loadErr: "Could not load comments right now.",
      nickLabel: "Nickname",
      nickPlaceholder: "e.g. V_NightCity",
      bodyLabel: "Comment",
      bodyPlaceholder: "Write your thoughts or question...",
      replyingTo: "Replying to",
      cancelReply: "Cancel",
      submit: "Post comment",
      submitting: "Posting...",
      replyBtn: "Reply",
      hideBtn: "Hide",
      authorBadge: "0utKast",
      sentOk: "Comment published.",
      hiddenOk: "Comment hidden.",
      modBtn: "Moderation",
      modPrompt: "Enter Cloudflare moderator token (leave empty to sign out):",
      modActive: "Moderator mode active",
      confirmHide: "Hide this comment?",
      countOne: "1 comment",
      countMany: "{n} comments",
    },
  };

  const state = {
    lang: localStorage.getItem("outkast_lang") === "en" ? "en" : "es",
    comments: [],
    loading: false,
    error: "",
    statusMsg: "",
    statusErr: false,
    replyTo: null,
    formStartedAt: Date.now(),
    adminToken: sessionStorage.getItem("outkast_admin_token") || "",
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

  function countLabel(n) {
    if (n === 1) return t("countOne");
    return t("countMany").replace("{n}", String(n));
  }

  function getApiBase() {
    return typeof window.getOutkastApiBase === "function" ? window.getOutkastApiBase() : "";
  }

  function render() {
    const apiBase = getApiBase();
    const total = state.comments.length;

    if (!apiBase) {
      container.innerHTML = `
        <div class="comments-head">
          <div>
            <span class="section-kicker">${esc(t("kicker"))}</span>
            <h2 class="comments-title">${esc(t("title"))}</h2>
          </div>
        </div>
        <p class="inline-status">${esc(t("pendingSetup"))}</p>
      `;
      return;
    }

    const roots = state.comments.filter((c) => !c.parent_id);
    const repliesByParent = new Map();
    state.comments.forEach((c) => {
      if (!c.parent_id) return;
      const list = repliesByParent.get(c.parent_id) || [];
      list.push(c);
      repliesByParent.set(c.parent_id, list);
    });

    const renderItem = (c, isReply) => {
      const badge = Number(c.is_admin) === 1
        ? `<span class="comment-author-badge">${esc(t("authorBadge"))}</span>`
        : "";
      const replyAction = !isReply
        ? `<button type="button" class="text-action-btn" data-reply-id="${c.id}" data-reply-author="${esc(c.author_name)}">${esc(t("replyBtn"))}</button>`
        : "";
      const modAction = state.adminToken
        ? `<button type="button" class="text-action-btn is-danger" data-hide-id="${c.id}">${esc(t("hideBtn"))}</button>`
        : "";

      const childReplies = !isReply ? (repliesByParent.get(c.id) || []) : [];
      const repliesHtml = childReplies.length
        ? `<div class="comment-replies">${childReplies.map((r) => renderItem(r, true)).join("")}</div>`
        : "";

      return `
        <article class="comment-item" id="comment-${c.id}">
          <div class="comment-meta">
            <div class="comment-author-wrap">
              <strong>${esc(c.author_name)}</strong>
              ${badge}
            </div>
            <time datetime="${esc(c.created_at)}">${esc(formatDate(c.created_at))}</time>
          </div>
          <p class="comment-body">${formatBody(c.body)}</p>
          <div class="comment-actions">
            ${replyAction}
            ${modAction}
          </div>
          ${repliesHtml}
        </article>
      `;
    };

    let listHtml = "";
    if (state.loading) {
      listHtml = `<p class="inline-status">${esc(t("loading"))}</p>`;
    } else if (state.error) {
      listHtml = `<p class="inline-status is-error">${esc(state.error)}</p>`;
    } else if (!roots.length) {
      listHtml = `<p class="inline-status">${esc(t("empty"))}</p>`;
    } else {
      listHtml = `<div class="comment-list">${roots.map((c) => renderItem(c, false)).join("")}</div>`;
    }

    const savedNick = localStorage.getItem("outkast_nick") || "";
    const replyBanner = state.replyTo
      ? `<div class="comment-reply-banner">
           <span>${esc(t("replyingTo"))} <strong>${esc(state.replyTo.author)}</strong></span>
           <button type="button" class="text-action-btn" id="cancelReplyBtn">${esc(t("cancelReply"))}</button>
         </div>`
      : "";
    const statusHtml = state.statusMsg
      ? `<p class="inline-status ${state.statusErr ? "is-error" : "is-ok"}">${esc(state.statusMsg)}</p>`
      : "";

    container.innerHTML = `
      <div class="comments-head">
        <div>
          <span class="section-kicker">${esc(t("kicker"))}</span>
          <h2 class="comments-title">${esc(t("title"))} <span class="comments-count">(${esc(countLabel(total))})</span></h2>
          <p class="comments-sub">${esc(t("subtitle"))}</p>
        </div>
        <button type="button" class="mod-toggle-btn ${state.adminToken ? "is-active" : ""}" id="commentsModBtn">
          ${esc(state.adminToken ? t("modActive") : t("modBtn"))}
        </button>
      </div>

      <form class="comment-form" id="commentForm" novalidate>
        ${replyBanner}
        <div class="form-row-grid">
          <div class="field-group">
            <label for="commentAuthor">${esc(t("nickLabel"))}</label>
            <input type="text" id="commentAuthor" name="author_name" minlength="2" maxlength="40" required
              value="${esc(savedNick)}" placeholder="${esc(t("nickPlaceholder"))}" />
          </div>
        </div>
        <div class="hp-field" aria-hidden="true">
          <label for="commentWebsite">Website</label>
          <input type="text" id="commentWebsite" name="website" tabindex="-1" autocomplete="off" />
        </div>
        <div class="field-group">
          <label for="commentBody">${esc(t("bodyLabel"))}</label>
          <textarea id="commentBody" name="body" rows="3" minlength="3" maxlength="2000" required
            placeholder="${esc(t("bodyPlaceholder"))}"></textarea>
        </div>
        <div class="form-foot">
          <span class="char-counter" id="commentCounter">0 / 2000</span>
          <button type="submit" class="btn btn-primary" id="commentSubmitBtn">${esc(t("submit"))}</button>
        </div>
        ${statusHtml}
      </form>

      ${listHtml}
    `;

    bindRenderedEvents();
  }

  function bindRenderedEvents() {
    const bodyEl = document.getElementById("commentBody");
    const counterEl = document.getElementById("commentCounter");
    if (bodyEl && counterEl) {
      bodyEl.addEventListener("input", () => {
        counterEl.textContent = `${bodyEl.value.length} / 2000`;
      });
    }

    document.getElementById("cancelReplyBtn")?.addEventListener("click", () => {
      state.replyTo = null;
      render();
    });

    document.getElementById("commentsModBtn")?.addEventListener("click", () => {
      const tok = window.prompt(t("modPrompt"), state.adminToken);
      if (tok === null) return;
      state.adminToken = tok.trim();
      if (state.adminToken) {
        sessionStorage.setItem("outkast_admin_token", state.adminToken);
      } else {
        sessionStorage.removeItem("outkast_admin_token");
      }
      render();
    });

    container.querySelectorAll("[data-reply-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.replyTo = {
          id: Number(btn.dataset.replyId),
          author: btn.dataset.replyAuthor || "",
        };
        state.statusMsg = "";
        render();
        document.getElementById("commentBody")?.focus();
      });
    });

    container.querySelectorAll("[data-hide-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!window.confirm(t("confirmHide"))) return;
        const apiBase = getApiBase();
        const id = Number(btn.dataset.hideId);
        const res = await fetch(`${apiBase}/api/admin/comments/${id}`, {
          method: "DELETE",
          headers: { "X-Admin-Token": state.adminToken },
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          state.statusMsg = data.error || t("loadErr");
          state.statusErr = true;
          render();
          return;
        }
        state.statusMsg = t("hiddenOk");
        state.statusErr = false;
        await loadComments();
      });
    });

    document.getElementById("commentForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const apiBase = getApiBase();
      const authorInput = document.getElementById("commentAuthor");
      const bodyInput = document.getElementById("commentBody");
      const hpInput = document.getElementById("commentWebsite");
      const submitBtn = document.getElementById("commentSubmitBtn");

      const authorName = (authorInput?.value || "").trim();
      const body = (bodyInput?.value || "").trim();
      const website = (hpInput?.value || "").trim();

      if (authorName.length < 2 || body.length < 3) {
        state.statusMsg = state.lang === "es"
          ? "Escribe un apodo (mín. 2 caracteres) y un comentario (mín. 3 caracteres)."
          : "Enter a nickname (min 2 chars) and comment (min 3 chars).";
        state.statusErr = true;
        render();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = t("submitting");
      }

      const headers = { "Content-Type": "application/json" };
      if (state.adminToken) headers["X-Admin-Token"] = state.adminToken;

      try {
        const res = await fetch(`${apiBase}/api/comments`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            page_id: pageId,
            parent_id: state.replyTo ? state.replyTo.id : null,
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
        state.replyTo = null;
        state.statusMsg = t("sentOk");
        state.statusErr = false;
        state.formStartedAt = Date.now();
        await loadComments();
      } catch {
        state.statusMsg = t("loadErr");
        state.statusErr = true;
        render();
      }
    });
  }

  async function loadComments() {
    const apiBase = getApiBase();
    if (!apiBase) {
      render();
      return;
    }
    state.loading = true;
    state.error = "";
    render();
    try {
      const res = await fetch(`${apiBase}/api/comments?page_id=${encodeURIComponent(pageId)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "API error");
      state.comments = data.comments || [];
    } catch {
      state.error = t("loadErr");
    } finally {
      state.loading = false;
      render();
    }
  }

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.lang = btn.dataset.lang === "en" ? "en" : "es";
      render();
    });
  });

  loadComments();
})();
