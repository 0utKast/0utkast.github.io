import { renderGateHtml } from "./gateHtml.js";
import { renderReaderHtml } from "./readerHtml.js";

const COOKIE_NAME = "ok_books_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const SESSION_CONTEXT = "outkast-paris-books-session-v1";
const SLUG_RE = /^barrio-\d+$/;

const MIME_TYPES = {
  pdf: "application/pdf",
  mp3: "audio/mpeg",
  json: "application/json; charset=utf-8",
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  html: "text/html; charset=utf-8",
  txt: "text/plain; charset=utf-8",
};

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function parseBool(val) {
  return String(val || "").trim().toLowerCase() === "true";
}

function getPublicBooksSet(env) {
  if (!env.PUBLIC_BOOKS_JSON) return new Set();
  try {
    const arr = JSON.parse(env.PUBLIC_BOOKS_JSON);
    if (Array.isArray(arr)) {
      return new Set(arr.map((s) => String(s || "").trim()).filter(Boolean));
    }
  } catch (_) {}
  return new Set();
}

function isBookPublic(slug, env) {
  if (parseBool(env.PUBLIC_ACCESS)) return true;
  return getPublicBooksSet(env).has(slug);
}

function isOriginAllowed(origin, env) {
  if (!origin) return false;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  const list = String(env.ALLOWED_ORIGINS || "https://videotutoriales.com")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.includes(origin);
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Range",
    "Access-Control-Expose-Headers": "Accept-Ranges, Content-Range, Content-Length, ETag",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (isOriginAllowed(origin, env)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
  }
  return headers;
}

function noIndexHeaders(isPublic) {
  return isPublic ? {} : { "X-Robots-Tag": "noindex, nofollow, noarchive" };
}

function getCookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  const parts = raw.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return "";
}

async function deriveSessionToken(accessKey) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(accessKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(SESSION_CONTEXT));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function buildSessionCookie(token, request, clear = false) {
  const url = new URL(request.url);
  const isLocalHttp =
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  const maxAge = clear ? 0 : SESSION_TTL_SECONDS;
  const val = clear ? "" : encodeURIComponent(token);
  if (isLocalHttp) {
    return `${COOKIE_NAME}=${val}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
  }
  return `${COOKIE_NAME}=${val}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${maxAge}`;
}

async function isAuthenticatedRequest(request, env) {
  const secret = String(env.ACCESS_KEY || "");
  if (!secret) return false;

  const authHeader = request.headers.get("Authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (constantTimeEqual(bearer, secret)) return true;
  }

  const cookieVal = getCookie(request, COOKIE_NAME);
  if (!cookieVal) return false;
  const expected = await deriveSessionToken(secret);
  return constantTimeEqual(cookieVal, expected);
}

function jsonResponse(request, env, status, payload, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(request, env),
      ...extraHeaders,
    },
  });
}

async function readCatalogFromR2(env) {
  const obj = await env.BUCKET.get("catalog.json");
  if (!obj) return { updatedAt: null, books: [] };
  const data = await obj.json();
  return {
    updatedAt: data.updatedAt || null,
    books: Array.isArray(data.books) ? data.books : [],
  };
}

function sanitizeNextPath(raw) {
  const s = String(raw || "/").trim();
  if (s.startsWith("/") && !s.startsWith("//") && !s.includes("\\")) {
    return s;
  }
  return "/";
}

function getContentType(path) {
  const ext = path.split(".").pop().toLowerCase();
  return MIME_TYPES[ext] || "application/octet-stream";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let pathname = "/";
    try {
      pathname = decodeURIComponent(url.pathname).replace(/\/{2,}/g, "/");
    } catch (_) {
      return new Response("Bad Request", { status: 400 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const publicAccess = parseBool(env.PUBLIC_ACCESS);
    const publicBooksSet = getPublicBooksSet(env);
    const allowMp3Download = parseBool(env.ALLOW_PUBLIC_MP3_DOWNLOAD);

    if (pathname === "/robots.txt") {
      const body = publicAccess
        ? "User-agent: *\nAllow: /\n"
        : "User-agent: *\nDisallow: /\n";
      return new Response(body, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache",
        },
      });
    }

    if (pathname === "/favicon.ico") {
      return new Response(null, { status: 204 });
    }

    if (pathname === "/api/session" && (request.method === "GET" || request.method === "HEAD")) {
      const authenticated = await isAuthenticatedRequest(request, env);
      const publicBooks = Array.from(publicBooksSet).sort();
      return jsonResponse(
        request,
        env,
        200,
        {
          authenticated,
          publicAccess,
          publicBooks,
          hasPublicContent: publicAccess || publicBooks.length > 0,
        },
        {
          "Cache-Control": "no-store",
          ...noIndexHeaders(publicAccess),
        }
      );
    }

    if (pathname === "/api/lock" && request.method === "POST") {
      return jsonResponse(
        request,
        env,
        200,
        { ok: true },
        {
          "Set-Cookie": buildSessionCookie("", request, true),
          "Cache-Control": "no-store",
        }
      );
    }

    if (pathname === "/api/unlock" && request.method === "POST") {
      const secret = String(env.ACCESS_KEY || "");
      if (!secret) {
        return jsonResponse(request, env, 503, { error: "ACCESS_KEY secret not configured." });
      }
      const ctype = (request.headers.get("Content-Type") || "").toLowerCase();
      let suppliedKey = "";
      let nextPath = "/";
      let isForm = false;

      if (ctype.includes("application/json")) {
        try {
          const body = await request.json();
          suppliedKey = String(body?.key ?? "").trim();
          nextPath = sanitizeNextPath(body?.next ?? "/");
        } catch (_) {
          return jsonResponse(request, env, 400, { error: "Invalid JSON." });
        }
      } else {
        isForm = true;
        try {
          const fd = await request.formData();
          suppliedKey = String(fd.get("key") ?? "").trim();
          nextPath = sanitizeNextPath(fd.get("next") ?? "/");
        } catch (_) {
          return new Response("Bad Request", { status: 400 });
        }
      }

      if (!constantTimeEqual(suppliedKey, secret)) {
        if (isForm) {
          return new Response(
            renderGateHtml({ nextPath, errorMsg: "Clave incorrecta. Inténtalo de nuevo." }),
            {
              status: 401,
              headers: {
                "Content-Type": "text/html; charset=utf-8",
                "Cache-Control": "no-store",
                "X-Robots-Tag": "noindex, nofollow, noarchive",
              },
            }
          );
        }
        return jsonResponse(
          request,
          env,
          401,
          { ok: false, error: "Clave incorrecta." },
          { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow, noarchive" }
        );
      }

      const token = await deriveSessionToken(secret);
      const setCookie = buildSessionCookie(token, request, false);

      if (isForm) {
        return new Response(null, {
          status: 303,
          headers: {
            Location: new URL(nextPath, url.origin).toString(),
            "Set-Cookie": setCookie,
            "Cache-Control": "no-store",
          },
        });
      }

      return jsonResponse(
        request,
        env,
        200,
        { ok: true, authenticated: true },
        {
          "Set-Cookie": setCookie,
          "Cache-Control": "no-store",
          ...noIndexHeaders(publicAccess),
        }
      );
    }

    if (pathname === "/api/catalog" && (request.method === "GET" || request.method === "HEAD")) {
      const authenticated = await isAuthenticatedRequest(request, env);
      const catalog = await readCatalogFromR2(env);
      const visibleBooks = catalog.books
        .filter((b) => authenticated || isBookPublic(b.slug, env))
        .map((b) => ({
          ...b,
          visibility: isBookPublic(b.slug, env) ? "public" : "private",
          readerUrl: `${url.origin}/${b.slug}/`,
          coverUrl: `${url.origin}/${b.slug}/cover.webp`,
          fullAudioUrl: b.fullAudioPath ? `${url.origin}/${b.slug}/${b.fullAudioPath}` : null,
          allowAudioDownload: Boolean(authenticated || allowMp3Download),
        }));

      return jsonResponse(
        request,
        env,
        200,
        {
          authenticated,
          publicAccess,
          updatedAt: catalog.updatedAt,
          count: visibleBooks.length,
          books: visibleBooks,
        },
        {
          "Cache-Control": "private, no-store",
          ...noIndexHeaders(publicAccess),
        }
      );
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    const authenticated = await isAuthenticatedRequest(request, env);

    if (pathname === "/") {
      if (authenticated || publicAccess || publicBooksSet.size > 0) {
        return Response.redirect("https://videotutoriales.com/books/guias-paris/", 302);
      }
      return new Response(renderGateHtml({ nextPath: "/" }), {
        status: 401,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow, noarchive",
        },
      });
    }

    const trimmed = pathname.replace(/^\//, "");
    const slashIdx = trimmed.indexOf("/");

    // Bare `/barrio-N` -> 301 `/barrio-N/`
    if (slashIdx < 0) {
      if (SLUG_RE.test(trimmed)) {
        url.pathname = `/${trimmed}/`;
        return Response.redirect(url.toString(), 301);
      }
      return new Response("Not Found", {
        status: 404,
        headers: noIndexHeaders(publicAccess),
      });
    }

    const slug = trimmed.slice(0, slashIdx);
    const assetPath = trimmed.slice(slashIdx + 1).replace(/^\/+/, "");

    if (!SLUG_RE.test(slug) || assetPath.includes("..") || assetPath.includes("\\")) {
      return new Response("Not Found", {
        status: 404,
        headers: noIndexHeaders(publicAccess),
      });
    }

    const bookPublic = isBookPublic(slug, env);
    if (!authenticated && !bookPublic) {
      const wantsHtml = assetPath === "" || assetPath === "index.html";
      if (wantsHtml) {
        return new Response(
          renderGateHtml({ nextPath: `/${slug}/` }),
          {
            status: 401,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
              "X-Robots-Tag": "noindex, nofollow, noarchive",
            },
          }
        );
      }
      return new Response("Unauthorized", {
        status: 401,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow, noarchive",
          ...corsHeaders(request, env),
        },
      });
    }

    // Reader HTML route
    if (assetPath === "" || assetPath === "index.html") {
      const catalog = await readCatalogFromR2(env);
      const book = catalog.books.find((b) => b.slug === slug);
      if (!book) {
        return new Response("Book not found", {
          status: 404,
          headers: noIndexHeaders(bookPublic),
        });
      }
      const accessibleBooks = catalog.books.filter(
        (b) => authenticated || isBookPublic(b.slug, env)
      );
      const html = renderReaderHtml({
        book,
        allBooks: accessibleBooks,
        isAuthenticated: authenticated,
        isPublic: bookPublic,
        allowMp3Download,
        catalogUpdatedAt: catalog.updatedAt || "",
      });
      return new Response(request.method === "HEAD" ? null : html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": bookPublic ? "public, max-age=300, no-transform" : "private, no-store",
          "X-Reader-UI": "curtains-v2",
          ...noIndexHeaders(bookPublic),
        },
      });
    }

    // R2 asset route (PDF, MP3, JSON manifest, cover.webp) with full HTTP Range support
    const r2Key = `${slug}/${assetPath}`;
    const headers = new Headers();
    headers.set("Content-Type", getContentType(assetPath));
    headers.set("Accept-Ranges", "bytes");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set(
      "Cross-Origin-Resource-Policy",
      bookPublic ? "cross-origin" : "same-site"
    );
    const isJson = assetPath.toLowerCase().endsWith(".json");
    headers.set(
      "Cache-Control",
      isJson
        ? (bookPublic ? "public, max-age=60, must-revalidate" : "private, no-cache")
        : (bookPublic ? "public, max-age=604800, no-transform" : "private, max-age=0, must-revalidate, no-transform")
    );
    if (!bookPublic) {
      headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    }
    const ch = corsHeaders(request, env);
    for (const [k, v] of Object.entries(ch)) headers.set(k, v);

    const wantsDownload = url.searchParams.get("download") === "1";
    const isMp3 = assetPath.toLowerCase().endsWith(".mp3");
    if (wantsDownload) {
      if (isMp3 && !authenticated && !allowMp3Download) {
        return new Response("Forbidden", {
          status: 403,
          headers: {
            "Cache-Control": "no-store",
            ...noIndexHeaders(bookPublic),
            ...ch,
          },
        });
      }
      const rawName = (url.searchParams.get("name") || "").trim();
      const baseName = assetPath.split("/").pop() || "archivo";
      let dlName = rawName.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "");
      if (!dlName) dlName = baseName;
      if (isMp3 && !dlName.toLowerCase().endsWith(".mp3")) dlName += ".mp3";
      headers.set("Content-Disposition", `attachment; filename="${dlName}"`);
    }

    const range = request.headers.get("Range");
    const object = request.method === "HEAD"
      ? await env.BUCKET.head(r2Key)
      : await env.BUCKET.get(r2Key, range ? { range: request.headers } : {});

    if (!object) {
      return new Response("Not Found", { status: 404, headers });
    }

    if (object.httpEtag) {
      headers.set("ETag", object.httpEtag);
      if (!range && request.headers.get("If-None-Match") === object.httpEtag) {
        return new Response(null, { status: 304, headers });
      }
    }

    if (range && object.range) {
      const first = object.range.offset ?? (object.size - object.range.suffix);
      const length = object.range.length ?? (object.size - first);
      headers.set("Content-Range", `bytes ${first}-${first + length - 1}/${object.size}`);
      headers.set("Content-Length", String(length));
      return new Response(request.method === "HEAD" ? null : object.body, {
        status: 206,
        headers,
      });
    }

    headers.set("Content-Length", String(object.size));
    return new Response(request.method === "HEAD" ? null : object.body, {
      status: 200,
      headers,
    });
  },
};
