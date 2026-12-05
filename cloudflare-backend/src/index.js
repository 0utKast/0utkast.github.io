/**
 * 0utKast Community Worker (Cloudflare Workers + D1 SQLite)
 * Dos módulos independientes:
 *   1) Comentarios por página (/api/comments)
 *   2) Subportal Foro (/api/forum/threads)
 */

const VALID_PAGE_ID = /^(post|highlight):[a-z0-9-]+$/;
const VALID_CATEGORIES = new Set(["general"]);
const URL_REGEX = /https?:\/\/\S+/gi;

function isOriginAllowed(origin, env) {
  if (!origin) return false;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  const list = String(env.ALLOWED_ORIGINS || "https://0utkast.github.io")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.includes(origin);
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = isOriginAllowed(origin, env);
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Admin-Token",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
  if (allowed) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(request, env, status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(request, env),
    },
  });
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isAdminRequest(request, env) {
  const secret = String(env.ADMIN_TOKEN || "");
  if (!secret) return false;
  const provided = request.headers.get("X-Admin-Token") || "";
  return constantTimeEqual(provided, secret);
}

async function hashIp(request, env) {
  const ip =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For") ||
    "127.0.0.1";
  const salt = String(env.IP_SALT || "default-dev-salt");
  const data = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function cleanText(val) {
  return String(val ?? "").replace(/\r\n/g, "\n").trim();
}

function countUrls(text) {
  const matches = text.match(URL_REGEX);
  return matches ? matches.length : 0;
}

async function checkAntiSpamAndFields(payload, fields, isAdmin) {
  if (!payload || typeof payload !== "object") {
    return "Invalid JSON payload.";
  }
  if (cleanText(payload.website).length > 0) {
    return "Spam check failed.";
  }
  if (!isAdmin) {
    const elapsed = Number(payload.elapsed_ms);
    if (!Number.isFinite(elapsed) || elapsed < 1200) {
      return "Submitted too quickly. Please wait a moment and try again.";
    }
  }
  for (const spec of fields) {
    const val = cleanText(payload[spec.name]);
    if (val.length < spec.min || val.length > spec.max) {
      return `${spec.label} must be between ${spec.min} and ${spec.max} characters.`;
    }
    if (!isAdmin && countUrls(val) > 3) {
      return `Too many links in ${spec.label}.`;
    }
  }
  return null;
}

async function checkRateLimit(env, ipHash, action, windowSeconds, maxCount) {
  const nowSec = Math.floor(Date.now() / 1000);
  const windowStart = Math.floor(nowSec / windowSeconds) * windowSeconds;
  const row = await env.DB.prepare(
    "SELECT count FROM rate_limits WHERE ip_hash = ? AND action = ? AND window_start = ?"
  )
    .bind(ipHash, action, windowStart)
    .first();

  const current = row ? Number(row.count) : 0;
  if (current >= maxCount) {
    return false;
  }

  await env.DB.prepare(
    "INSERT INTO rate_limits (ip_hash, action, window_start, count) VALUES (?, ?, ?, 1) " +
      "ON CONFLICT(ip_hash, action, window_start) DO UPDATE SET count = count + 1"
  )
    .bind(ipHash, action, windowStart)
    .run();

  return true;
}

async function handleGetComments(request, env, url) {
  const pageId = cleanText(url.searchParams.get("page_id"));
  if (!VALID_PAGE_ID.test(pageId)) {
    return jsonResponse(request, env, 400, { error: "Invalid page_id format." });
  }

  const { results } = await env.DB.prepare(
    "SELECT id, page_id, parent_id, author_name, body, is_admin, created_at " +
      "FROM comments WHERE page_id = ? AND status = 'published' ORDER BY created_at ASC, id ASC LIMIT 200"
  )
    .bind(pageId)
    .all();

  return jsonResponse(request, env, 200, { page_id: pageId, comments: results || [] });
}

async function handlePostComment(request, env) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(request, env, 400, { error: "Malformed JSON." });
  }

  const admin = isAdminRequest(request, env);
  const err = await checkAntiSpamAndFields(
    payload,
    [
      { name: "author_name", label: "Author name", min: 2, max: 40 },
      { name: "body", label: "Comment", min: 3, max: 2000 },
    ],
    admin
  );
  if (err) return jsonResponse(request, env, 400, { error: err });

  const pageId = cleanText(payload.page_id);
  if (!VALID_PAGE_ID.test(pageId)) {
    return jsonResponse(request, env, 400, { error: "Invalid page_id format." });
  }

  let parentId = null;
  if (payload.parent_id !== undefined && payload.parent_id !== null && payload.parent_id !== "") {
    const parsedParent = Number(payload.parent_id);
    if (!Number.isInteger(parsedParent) || parsedParent <= 0) {
      return jsonResponse(request, env, 400, { error: "Invalid parent_id." });
    }
    const parentRow = await env.DB.prepare(
      "SELECT id, parent_id FROM comments WHERE id = ? AND page_id = ? AND status = 'published'"
    )
      .bind(parsedParent, pageId)
      .first();
    if (!parentRow) {
      return jsonResponse(request, env, 404, { error: "Parent comment not found." });
    }
    if (parentRow.parent_id !== null) {
      return jsonResponse(request, env, 400, { error: "Only 1-level replies are supported." });
    }
    parentId = parsedParent;
  }

  const ipHash = await hashIp(request, env);
  if (!admin) {
    const allowed = await checkRateLimit(env, ipHash, "comment", 600, 6);
    if (!allowed) {
      return jsonResponse(request, env, 429, { error: "Too many comments. Please wait a few minutes." });
    }
  }

  const authorName = cleanText(payload.author_name);
  const body = cleanText(payload.body);
  const isAdminFlag = admin ? 1 : 0;

  const insertRes = await env.DB.prepare(
    "INSERT INTO comments (page_id, parent_id, author_name, body, is_admin, status, ip_hash) " +
      "VALUES (?, ?, ?, ?, ?, 'published', ?)"
  )
    .bind(pageId, parentId, authorName, body, isAdminFlag, ipHash)
    .run();

  const created = await env.DB.prepare(
    "SELECT id, page_id, parent_id, author_name, body, is_admin, created_at FROM comments WHERE id = ?"
  )
    .bind(insertRes.meta.last_row_id)
    .first();

  return jsonResponse(request, env, 201, { comment: created });
}

async function handleGetThreads(request, env, url) {
  const category = cleanText(url.searchParams.get("category") || "general").toLowerCase();
  if (!VALID_CATEGORIES.has(category)) {
    return jsonResponse(request, env, 400, { error: "Unsupported category." });
  }
  const q = cleanText(url.searchParams.get("q") || "").toLowerCase();
  const sort = cleanText(url.searchParams.get("sort") || "recent");
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 30), 1), 50);
  const offset = Math.max(Number(url.searchParams.get("offset") || 0), 0);

  const orderClause =
    sort === "top"
      ? "t.is_pinned DESC, t.upvotes DESC, t.last_activity_at DESC, t.id DESC"
      : "t.is_pinned DESC, t.last_activity_at DESC, t.id DESC";

  let sql =
    "SELECT t.id, t.category, t.title, t.author_name, t.body, t.is_admin, t.is_pinned, t.is_locked, " +
    "t.upvotes, t.created_at, t.last_activity_at, " +
    "(SELECT COUNT(*) FROM forum_replies r WHERE r.thread_id = t.id AND r.status = 'published') AS reply_count " +
    "FROM forum_threads t WHERE t.category = ? AND t.status = 'published'";
  const binds = [category];

  if (q) {
    sql += " AND (LOWER(t.title) LIKE ? OR LOWER(t.body) LIKE ? OR LOWER(t.author_name) LIKE ?)";
    const pattern = `%${q}%`;
    binds.push(pattern, pattern, pattern);
  }

  sql += ` ORDER BY ${orderClause} LIMIT ? OFFSET ?`;
  binds.push(limit, offset);

  const { results } = await env.DB.prepare(sql).bind(...binds).all();
  return jsonResponse(request, env, 200, { category, threads: results || [] });
}

async function handlePostThread(request, env) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(request, env, 400, { error: "Malformed JSON." });
  }

  const admin = isAdminRequest(request, env);
  const err = await checkAntiSpamAndFields(
    payload,
    [
      { name: "title", label: "Title", min: 4, max: 140 },
      { name: "author_name", label: "Author name", min: 2, max: 40 },
      { name: "body", label: "Message", min: 5, max: 4000 },
    ],
    admin
  );
  if (err) return jsonResponse(request, env, 400, { error: err });

  const category = cleanText(payload.category || "general").toLowerCase();
  if (!VALID_CATEGORIES.has(category)) {
    return jsonResponse(request, env, 400, { error: "Unsupported category." });
  }

  const ipHash = await hashIp(request, env);
  if (!admin) {
    const allowed = await checkRateLimit(env, ipHash, "thread", 1800, 3);
    if (!allowed) {
      return jsonResponse(request, env, 429, { error: "Too many new threads. Please wait before posting again." });
    }
  }

  const title = cleanText(payload.title);
  const authorName = cleanText(payload.author_name);
  const body = cleanText(payload.body);
  const isAdminFlag = admin ? 1 : 0;

  const insertRes = await env.DB.prepare(
    "INSERT INTO forum_threads (category, title, author_name, body, is_admin, status, ip_hash) " +
      "VALUES (?, ?, ?, ?, ?, 'published', ?)"
  )
    .bind(category, title, authorName, body, isAdminFlag, ipHash)
    .run();

  const created = await env.DB.prepare(
    "SELECT id, category, title, author_name, body, is_admin, is_pinned, is_locked, upvotes, created_at, last_activity_at, 0 AS reply_count " +
      "FROM forum_threads WHERE id = ?"
  )
    .bind(insertRes.meta.last_row_id)
    .first();

  return jsonResponse(request, env, 201, { thread: created });
}

async function handleGetThreadDetail(request, env, threadId) {
  const thread = await env.DB.prepare(
    "SELECT id, category, title, author_name, body, is_admin, is_pinned, is_locked, upvotes, created_at, last_activity_at " +
      "FROM forum_threads WHERE id = ? AND status = 'published'"
  )
    .bind(threadId)
    .first();

  if (!thread) {
    return jsonResponse(request, env, 404, { error: "Thread not found." });
  }

  const { results } = await env.DB.prepare(
    "SELECT id, thread_id, author_name, body, is_admin, created_at " +
      "FROM forum_replies WHERE thread_id = ? AND status = 'published' ORDER BY created_at ASC, id ASC LIMIT 300"
  )
    .bind(threadId)
    .all();

  return jsonResponse(request, env, 200, { thread, replies: results || [] });
}

async function handlePostReply(request, env, threadId) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(request, env, 400, { error: "Malformed JSON." });
  }

  const thread = await env.DB.prepare(
    "SELECT id, is_locked FROM forum_threads WHERE id = ? AND status = 'published'"
  )
    .bind(threadId)
    .first();

  if (!thread) {
    return jsonResponse(request, env, 404, { error: "Thread not found." });
  }
  if (Number(thread.is_locked) === 1) {
    return jsonResponse(request, env, 403, { error: "Thread is locked." });
  }

  const admin = isAdminRequest(request, env);
  const err = await checkAntiSpamAndFields(
    payload,
    [
      { name: "author_name", label: "Author name", min: 2, max: 40 },
      { name: "body", label: "Reply", min: 3, max: 2000 },
    ],
    admin
  );
  if (err) return jsonResponse(request, env, 400, { error: err });

  const ipHash = await hashIp(request, env);
  if (!admin) {
    const allowed = await checkRateLimit(env, ipHash, "reply", 600, 6);
    if (!allowed) {
      return jsonResponse(request, env, 429, { error: "Too many replies. Please wait a few minutes." });
    }
  }

  const authorName = cleanText(payload.author_name);
  const body = cleanText(payload.body);
  const isAdminFlag = admin ? 1 : 0;

  const insertRes = await env.DB.prepare(
    "INSERT INTO forum_replies (thread_id, author_name, body, is_admin, status, ip_hash) " +
      "VALUES (?, ?, ?, ?, 'published', ?)"
  )
    .bind(threadId, authorName, body, isAdminFlag, ipHash)
    .run();

  await env.DB.prepare(
    "UPDATE forum_threads SET last_activity_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?"
  )
    .bind(threadId)
    .run();

  const created = await env.DB.prepare(
    "SELECT id, thread_id, author_name, body, is_admin, created_at FROM forum_replies WHERE id = ?"
  )
    .bind(insertRes.meta.last_row_id)
    .first();

  return jsonResponse(request, env, 201, { reply: created });
}

async function handleUpvoteThread(request, env, threadId) {
  const thread = await env.DB.prepare(
    "SELECT id, upvotes FROM forum_threads WHERE id = ? AND status = 'published'"
  )
    .bind(threadId)
    .first();
  if (!thread) {
    return jsonResponse(request, env, 404, { error: "Thread not found." });
  }

  const ipHash = await hashIp(request, env);
  const allowed = await checkRateLimit(env, ipHash, `upvote:${threadId}`, 86400 * 30, 1);
  if (!allowed) {
    return jsonResponse(request, env, 429, { error: "Already upvoted.", upvotes: thread.upvotes });
  }

  await env.DB.prepare("UPDATE forum_threads SET upvotes = upvotes + 1 WHERE id = ?")
    .bind(threadId)
    .run();

  const updated = await env.DB.prepare("SELECT id, upvotes FROM forum_threads WHERE id = ?")
    .bind(threadId)
    .first();

  return jsonResponse(request, env, 200, { thread: updated });
}

async function handleAdminPatchThread(request, env, threadId) {
  if (!isAdminRequest(request, env)) {
    return jsonResponse(request, env, 401, { error: "Unauthorized." });
  }
  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(request, env, 400, { error: "Malformed JSON." });
  }

  const updates = [];
  const binds = [];
  if (typeof payload.is_pinned === "boolean") {
    updates.push("is_pinned = ?");
    binds.push(payload.is_pinned ? 1 : 0);
  }
  if (typeof payload.is_locked === "boolean") {
    updates.push("is_locked = ?");
    binds.push(payload.is_locked ? 1 : 0);
  }
  if (payload.status === "published" || payload.status === "hidden") {
    updates.push("status = ?");
    binds.push(payload.status);
  }

  if (!updates.length) {
    return jsonResponse(request, env, 400, { error: "No valid fields to update." });
  }

  binds.push(threadId);
  await env.DB.prepare(`UPDATE forum_threads SET ${updates.join(", ")} WHERE id = ?`)
    .bind(...binds)
    .run();

  const updated = await env.DB.prepare(
    "SELECT id, category, title, author_name, body, is_admin, is_pinned, is_locked, upvotes, status, created_at, last_activity_at " +
      "FROM forum_threads WHERE id = ?"
  )
    .bind(threadId)
    .first();
  if (!updated) return jsonResponse(request, env, 404, { error: "Thread not found." });
  return jsonResponse(request, env, 200, { thread: updated });
}

async function handleAdminHide(request, env, table, id) {
  if (!isAdminRequest(request, env)) {
    return jsonResponse(request, env, 401, { error: "Unauthorized." });
  }
  const res = await env.DB.prepare(`UPDATE ${table} SET status = 'hidden' WHERE id = ?`)
    .bind(id)
    .run();
  if (!res.meta.changes) {
    return jsonResponse(request, env, 404, { error: "Record not found." });
  }
  return jsonResponse(request, env, 200, { ok: true, id });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    try {
      if (method === "GET" && path === "/api/health") {
        return jsonResponse(request, env, 200, { ok: true, service: "0utkast-community" });
      }

      // Module 1: Article & Highlight Comments
      if (method === "GET" && path === "/api/comments") {
        return await handleGetComments(request, env, url);
      }
      if (method === "POST" && path === "/api/comments") {
        return await handlePostComment(request, env);
      }
      const adminCommentMatch = path.match(/^\/api\/admin\/comments\/(\d+)$/);
      if (method === "DELETE" && adminCommentMatch) {
        return await handleAdminHide(request, env, "comments", Number(adminCommentMatch[1]));
      }

      // Module 2: Community Forum (General)
      if (method === "GET" && path === "/api/forum/threads") {
        return await handleGetThreads(request, env, url);
      }
      if (method === "POST" && path === "/api/forum/threads") {
        return await handlePostThread(request, env);
      }
      const threadDetailMatch = path.match(/^\/api\/forum\/threads\/(\d+)$/);
      if (method === "GET" && threadDetailMatch) {
        return await handleGetThreadDetail(request, env, Number(threadDetailMatch[1]));
      }
      const threadRepliesMatch = path.match(/^\/api\/forum\/threads\/(\d+)\/replies$/);
      if (method === "POST" && threadRepliesMatch) {
        return await handlePostReply(request, env, Number(threadRepliesMatch[1]));
      }
      const threadUpvoteMatch = path.match(/^\/api\/forum\/threads\/(\d+)\/upvote$/);
      if (method === "POST" && threadUpvoteMatch) {
        return await handleUpvoteThread(request, env, Number(threadUpvoteMatch[1]));
      }
      const adminThreadMatch = path.match(/^\/api\/admin\/threads\/(\d+)$/);
      if (adminThreadMatch) {
        const id = Number(adminThreadMatch[1]);
        if (method === "PATCH") return await handleAdminPatchThread(request, env, id);
        if (method === "DELETE") return await handleAdminHide(request, env, "forum_threads", id);
      }
      const adminReplyMatch = path.match(/^\/api\/admin\/replies\/(\d+)$/);
      if (method === "DELETE" && adminReplyMatch) {
        return await handleAdminHide(request, env, "forum_replies", Number(adminReplyMatch[1]));
      }

      return jsonResponse(request, env, 404, { error: "Not found." });
    } catch (err) {
      return jsonResponse(request, env, 500, { error: "Internal server error." });
    }
  },
};
