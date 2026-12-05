import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const PORT = 8787;
const BASE = `http://127.0.0.1:${PORT}`;
const ORIGIN = "https://0utkast.github.io";
const ADMIN_TOKEN = "test-admin-secret";

const isWin = process.platform === "win32";
const child = spawn(
  isWin ? "cmd.exe" : "npx",
  isWin
    ? ["/c", "npx", "wrangler", "dev", "--local", "--port", String(PORT), "--var", `ADMIN_TOKEN:${ADMIN_TOKEN}`, "--var", "IP_SALT:test-salt"]
    : ["wrangler", "dev", "--local", "--port", String(PORT), "--var", `ADMIN_TOKEN:${ADMIN_TOKEN}`, "--var", "IP_SALT:test-salt"],
  { stdio: ["ignore", "pipe", "pipe"] }
);

let logs = "";
child.stdout.on("data", (d) => { logs += d.toString(); });
child.stderr.on("data", (d) => { logs += d.toString(); });

async function waitForHealth() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return await r.json();
    } catch {
      // retry
    }
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error(`Worker failed to start:\n${logs}`);
}

async function req(path, opts = {}) {
  const headers = {
    Origin: ORIGIN,
    ...(opts.headers || {}),
  };
  if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
}

try {
  const health = await waitForHealth();
  assert.equal(health.ok, true);

  // 1. Anti-spam checks (honeypot & too-fast submit)
  const spamHp = await req("/api/comments", {
    method: "POST",
    body: {
      page_id: "post:the-netrunners-creed-v1",
      author_name: "Bot",
      body: "Buy now",
      website: "http://spam.example",
      elapsed_ms: 5000,
    },
  });
  assert.equal(spamHp.status, 400);

  const spamFast = await req("/api/comments", {
    method: "POST",
    body: {
      page_id: "post:the-netrunners-creed-v1",
      author_name: "FastBot",
      body: "Too fast",
      website: "",
      elapsed_ms: 200,
    },
  });
  assert.equal(spamFast.status, 400);

  // 2. Module 1: Comments (root + 1-level reply)
  const c1 = await req("/api/comments", {
    method: "POST",
    body: {
      page_id: "post:the-netrunners-creed-v1",
      author_name: "Tester",
      body: "Primer comentario de prueba.",
      website: "",
      elapsed_ms: 2500,
    },
  });
  assert.equal(c1.status, 201);
  assert.equal(c1.headers.get("access-control-allow-origin"), ORIGIN);
  const c1Id = c1.data.comment.id;

  const c2 = await req("/api/comments", {
    method: "POST",
    headers: { "X-Admin-Token": ADMIN_TOKEN },
    body: {
      page_id: "post:the-netrunners-creed-v1",
      parent_id: c1Id,
      author_name: "0utKast",
      body: "Respuesta oficial del autor.",
      website: "",
      elapsed_ms: 100,
    },
  });
  assert.equal(c2.status, 201);
  assert.equal(c2.data.comment.is_admin, 1);

  const listC = await req("/api/comments?page_id=post:the-netrunners-creed-v1");
  assert.equal(listC.status, 200);
  assert.ok(listC.data.comments.length >= 2);

  // 3. Module 2: Forum (thread, list, reply, upvote, detail)
  const t1 = await req("/api/forum/threads", {
    method: "POST",
    body: {
      category: "general",
      title: "Hilo de prueba en General",
      author_name: "Runner",
      body: "Probando la creación de hilos en la sección General.",
      website: "",
      elapsed_ms: 3000,
    },
  });
  assert.equal(t1.status, 201);
  const threadId = t1.data.thread.id;

  const listT = await req("/api/forum/threads?category=general&sort=recent");
  assert.equal(listT.status, 200);
  assert.ok(listT.data.threads.some((x) => x.id === threadId));

  const r1 = await req(`/api/forum/threads/${threadId}/replies`, {
    method: "POST",
    body: {
      author_name: "Netrunner2",
      body: "Respuesta dentro del hilo del foro.",
      website: "",
      elapsed_ms: 2200,
    },
  });
  assert.equal(r1.status, 201);

  const up1 = await req(`/api/forum/threads/${threadId}/upvote`, { method: "POST" });
  assert.equal(up1.status, 200);
  assert.equal(up1.data.thread.upvotes, 1);

  const det = await req(`/api/forum/threads/${threadId}`);
  assert.equal(det.status, 200);
  assert.equal(det.data.replies.length, 1);

  // 4. Admin moderation auth & actions
  const unauthPin = await req(`/api/admin/threads/${threadId}`, {
    method: "PATCH",
    body: { is_pinned: true },
  });
  assert.equal(unauthPin.status, 401);

  const authPin = await req(`/api/admin/threads/${threadId}`, {
    method: "PATCH",
    headers: { "X-Admin-Token": ADMIN_TOKEN },
    body: { is_pinned: true },
  });
  assert.equal(authPin.status, 200);
  assert.equal(authPin.data.thread.is_pinned, 1);

  const hideComment = await req(`/api/admin/comments/${c1Id}`, {
    method: "DELETE",
    headers: { "X-Admin-Token": ADMIN_TOKEN },
  });
  assert.equal(hideComment.status, 200);

  const listCAfter = await req("/api/comments?page_id=post:the-netrunners-creed-v1");
  assert.ok(!listCAfter.data.comments.some((x) => x.id === c1Id));

  console.log("[TEST API OK] Comments + Anti-spam + Forum General + Admin moderation verified.");
} finally {
  if (isWin && child.pid) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}
