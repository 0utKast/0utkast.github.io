// Civ2Web Online API (Auth, Cloud Saves on D1+R2, Global Hall of Fame Top 50)
// Mounted at `/civ2web/api/*` on `videotutoriales-games-host`.

const ALLOWED_SLOTS = new Set([
  'quick',
  'slot_1',
  'slot_2',
  'slot_3',
  'auto_1',
  'auto_2',
  'auto_3',
]);

const ALLOWED_VICTORY_KINDS = new Set(['spaceship', 'conquest', 'defeat', 'retired']);
const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/;
const MAX_SAVE_BYTES = 4 * 1024 * 1024; // 4 MB
const SESSION_DAYS = 30;
const PBKDF2_ITERS = 100000;

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (
    origin === 'https://juegos.videotutoriales.com' ||
    origin === 'https://videotutoriales.com' ||
    origin === 'https://www.videotutoriales.com'
  ) {
    return true;
  }
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

function buildCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const h = new Headers();
  if (isAllowedOrigin(origin)) {
    h.set('Access-Control-Allow-Origin', origin);
    h.set('Vary', 'Origin');
  }
  h.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  h.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  h.set('Access-Control-Max-Age', '86400');
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Cache-Control', 'no-store');
  return h;
}

function jsonResponse(request, status, data) {
  const headers = buildCorsHeaders(request);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(data), { status, headers });
}

function errorResponse(request, status, message, code) {
  return jsonResponse(request, status, {
    ok: false,
    error: message,
    ...(code ? { code } : {}),
  });
}

function bytesToHex(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let out = '';
  for (let i = 0; i < arr.length; i++) {
    out += arr[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex) {
  const len = Math.floor(hex.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function randomHex(byteLength) {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

async function sha256Hex(text) {
  const encoded = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(digest);
}

async function hashPassword(password, saltBytes) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return bytesToHex(bits);
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function sanitizeDisplayName(raw, fallback = 'Comandante') {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, 28);
}

function sanitizeShortText(raw, fallback = '', maxLen = 48) {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || fallback).slice(0, maxLen);
}

async function checkRateLimit(request, env, scope, limit, windowSec) {
  const ip =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';
  const salt = env.IP_SALT || 'civ2web-dev-salt';
  const bucketKey = await sha256Hex(`${salt}:${ip}:${scope}`);
  const nowSec = Math.floor(Date.now() / 1000);

  const row = await env.CIV2_DB.prepare(
    'SELECT count, reset_at FROM rate_limits WHERE bucket_key = ?',
  )
    .bind(bucketKey)
    .first();

  if (!row || Number(row.reset_at) <= nowSec) {
    await env.CIV2_DB.prepare(
      'INSERT OR REPLACE INTO rate_limits (bucket_key, count, reset_at) VALUES (?, 1, ?)',
    )
      .bind(bucketKey, nowSec + windowSec)
      .run();
    return true;
  }

  if (Number(row.count) >= limit) {
    return false;
  }

  await env.CIV2_DB.prepare('UPDATE rate_limits SET count = count + 1 WHERE bucket_key = ?')
    .bind(bucketKey)
    .run();
  return true;
}

function extractBearerToken(request) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.toLowerCase().startsWith('bearer ')) return null;
  const token = auth.slice(7).trim();
  return token.length >= 16 ? token : null;
}

async function authenticate(request, env, ctx) {
  const token = extractBearerToken(request);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const nowIso = new Date().toISOString();

  const row = await env.CIV2_DB.prepare(
    `SELECT u.id, u.username, u.display_name, u.created_at, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  )
    .bind(tokenHash, nowIso)
    .first();

  if (!row) return null;

  // Rolling session renewal when less than 15 days remain
  const expiresMs = Date.parse(row.expires_at);
  if (Number.isFinite(expiresMs) && expiresMs - Date.now() < 15 * 86400 * 1000) {
    const newExpiresIso = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();
    const renewTask = env.CIV2_DB.prepare(
      'UPDATE sessions SET expires_at = ? WHERE token_hash = ?',
    )
      .bind(newExpiresIso, tokenHash)
      .run();
    if (ctx?.waitUntil) ctx.waitUntil(renewTask);
  }

  return {
    tokenHash,
    user: {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      createdAt: row.created_at,
    },
  };
}

async function createSession(env, userId) {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const nowIso = new Date().toISOString();
  const expiresIso = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();

  await env.CIV2_DB.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
  )
    .bind(tokenHash, userId, nowIso, expiresIso)
    .run();

  return token;
}

async function parseJsonBody(request, maxBytes = 64 * 1024) {
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return { error: 'Payload demasiado grande.', status: 413 };
  }
  try {
    return { data: JSON.parse(text) };
  } catch {
    return { error: 'JSON inválido.', status: 400 };
  }
}

export async function handleCiv2WebApi(request, env, ctx) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }

  if (!env.CIV2_DB) {
    return errorResponse(request, 503, 'Base de datos CIV2_DB no configurada.');
  }

  const url = new URL(request.url);
  const pathname = decodeURIComponent(url.pathname).replace(/\/{2,}/g, '/');
  const route = pathname.replace(/^\/civ2web\/api/, '') || '/';
  const method = request.method.toUpperCase();

  try {
    // --- GET /health ---
    if (method === 'GET' && (route === '/health' || route === '/')) {
      const check = await env.CIV2_DB.prepare('SELECT 1 AS ok').first();
      return jsonResponse(request, 200, {
        ok: Boolean(check?.ok === 1),
        service: 'civ2web-api',
        db: Boolean(check?.ok === 1),
        ts: new Date().toISOString(),
      });
    }

    // --- POST /auth/register ---
    if (method === 'POST' && route === '/auth/register') {
      const allowed = await checkRateLimit(request, env, 'register', 10, 600);
      if (!allowed) {
        return errorResponse(request, 429, 'Demasiados registros desde esta IP. Inténtalo en unos minutos.');
      }

      const body = await parseJsonBody(request);
      if (body.error) return errorResponse(request, body.status, body.error);

      const rawUsername = typeof body.data?.username === 'string' ? body.data.username.trim() : '';
      const password = typeof body.data?.password === 'string' ? body.data.password : '';
      if (!USERNAME_RE.test(rawUsername)) {
        return errorResponse(
          request,
          400,
          'El usuario debe tener entre 3 y 24 caracteres (letras, números, _ . -).',
        );
      }
      if (password.length < 6 || password.length > 128) {
        return errorResponse(request, 400, 'La contraseña debe tener entre 6 y 128 caracteres.');
      }

      const username = rawUsername.toLowerCase();
      const displayName = sanitizeDisplayName(body.data?.displayName, rawUsername);

      const existing = await env.CIV2_DB.prepare('SELECT id FROM users WHERE username = ?')
        .bind(username)
        .first();
      if (existing) {
        return errorResponse(request, 409, 'Ese nombre de usuario ya está registrado.');
      }

      const userId = crypto.randomUUID();
      const saltBytes = new Uint8Array(16);
      crypto.getRandomValues(saltBytes);
      const saltHex = bytesToHex(saltBytes);
      const passwordHash = await hashPassword(password, saltBytes);
      const nowIso = new Date().toISOString();

      await env.CIV2_DB.prepare(
        `INSERT INTO users (id, username, display_name, password_hash, password_salt, created_at, last_login_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(userId, username, displayName, passwordHash, saltHex, nowIso, nowIso)
        .run();

      const token = await createSession(env, userId);
      return jsonResponse(request, 201, {
        ok: true,
        token,
        user: {
          id: userId,
          username,
          displayName,
          createdAt: nowIso,
        },
      });
    }

    // --- POST /auth/login ---
    if (method === 'POST' && route === '/auth/login') {
      const allowed = await checkRateLimit(request, env, 'login', 20, 600);
      if (!allowed) {
        return errorResponse(request, 429, 'Demasiados intentos de acceso. Espera unos minutos.');
      }

      const body = await parseJsonBody(request);
      if (body.error) return errorResponse(request, body.status, body.error);

      const username = typeof body.data?.username === 'string' ? body.data.username.trim().toLowerCase() : '';
      const password = typeof body.data?.password === 'string' ? body.data.password : '';
      if (!username || !password) {
        return errorResponse(request, 400, 'Introduce usuario y contraseña.');
      }

      const row = await env.CIV2_DB.prepare(
        'SELECT id, username, display_name, password_hash, password_salt, created_at FROM users WHERE username = ?',
      )
        .bind(username)
        .first();

      if (!row) {
        return errorResponse(request, 401, 'Usuario o contraseña incorrectos.');
      }

      const computedHash = await hashPassword(password, hexToBytes(row.password_salt));
      if (!timingSafeEqualHex(computedHash, row.password_hash)) {
        return errorResponse(request, 401, 'Usuario o contraseña incorrectos.');
      }

      const nowIso = new Date().toISOString();
      await env.CIV2_DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?')
        .bind(nowIso, row.id)
        .run();

      const token = await createSession(env, row.id);
      return jsonResponse(request, 200, {
        ok: true,
        token,
        user: {
          id: row.id,
          username: row.username,
          displayName: row.display_name,
          createdAt: row.created_at,
        },
      });
    }

    // --- GET /auth/me ---
    if (method === 'GET' && route === '/auth/me') {
      const auth = await authenticate(request, env, ctx);
      if (!auth) {
        return errorResponse(request, 401, 'Sesión no iniciada o caducada.');
      }
      return jsonResponse(request, 200, { ok: true, user: auth.user });
    }

    // --- POST /auth/logout ---
    if (method === 'POST' && route === '/auth/logout') {
      const token = extractBearerToken(request);
      if (token) {
        const tokenHash = await sha256Hex(token);
        await env.CIV2_DB.prepare('DELETE FROM sessions WHERE token_hash = ?')
          .bind(tokenHash)
          .run();
      }
      return jsonResponse(request, 200, { ok: true });
    }

    // --- GET /saves ---
    if (method === 'GET' && route === '/saves') {
      const auth = await authenticate(request, env, ctx);
      if (!auth) {
        return errorResponse(request, 401, 'Inicia sesión para ver tus partidas en la nube.');
      }
      const { results } = await env.CIV2_DB.prepare(
        `SELECT slot_key, civ_name, turn, year, map_name, size_bytes, updated_at
         FROM cloud_saves
         WHERE user_id = ?
         ORDER BY updated_at DESC`,
      )
        .bind(auth.user.id)
        .all();

      const saves = (results || []).map((r) => ({
        slotKey: r.slot_key,
        civName: r.civ_name,
        turn: Number(r.turn),
        year: Number(r.year),
        mapName: r.map_name,
        sizeBytes: Number(r.size_bytes),
        updatedAt: r.updated_at,
      }));
      return jsonResponse(request, 200, { ok: true, saves });
    }

    // --- /saves/:slotKey ---
    const saveMatch = route.match(/^\/saves\/([a-z0-9_]+)$/);
    if (saveMatch) {
      const slotKey = saveMatch[1];
      if (!ALLOWED_SLOTS.has(slotKey)) {
        return errorResponse(request, 400, 'Ranura de guardado no válida.');
      }

      const auth = await authenticate(request, env, ctx);
      if (!auth) {
        return errorResponse(request, 401, 'Inicia sesión para acceder a las partidas en la nube.');
      }

      const r2Key = `civ2web-saves/${auth.user.id}/${slotKey}.json`;

      if (method === 'PUT') {
        const rawText = await request.text();
        const sizeBytes = new TextEncoder().encode(rawText).byteLength;
        if (sizeBytes === 0) {
          return errorResponse(request, 400, 'Partida vacía.');
        }
        if (sizeBytes > MAX_SAVE_BYTES) {
          return errorResponse(request, 413, 'La partida supera el límite de 4 MB en la nube.');
        }

        let parsed;
        try {
          parsed = JSON.parse(rawText);
        } catch {
          return errorResponse(request, 400, 'El guardado no es un JSON válido.');
        }

        if (!parsed || typeof parsed.turn !== 'number' || !parsed.map) {
          return errorResponse(request, 400, 'Estructura de partida Civ2Web inválida.');
        }

        const humanCiv = Array.isArray(parsed.civs)
          ? parsed.civs.find((c) => c && c.id === parsed.humanCivId) || parsed.civs.find((c) => c?.isHuman)
          : null;
        const civName = sanitizeShortText(humanCiv?.name, 'Civilización', 32);
        const turn = Math.max(1, Math.min(9999, Math.trunc(Number(parsed.turn) || 1)));
        const year = Math.max(-4000, Math.min(9999, Math.trunc(Number(parsed.year) || -4000)));
        const mapName = sanitizeShortText(parsed.map?.name, 'Mapa', 48);
        const updatedAt = new Date().toISOString();

        await env.BUCKET.put(r2Key, rawText, {
          httpMetadata: { contentType: 'application/json; charset=utf-8' },
        });

        await env.CIV2_DB.prepare(
          `INSERT INTO cloud_saves (user_id, slot_key, r2_key, civ_name, turn, year, map_name, size_bytes, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, slot_key) DO UPDATE SET
             r2_key = excluded.r2_key,
             civ_name = excluded.civ_name,
             turn = excluded.turn,
             year = excluded.year,
             map_name = excluded.map_name,
             size_bytes = excluded.size_bytes,
             updated_at = excluded.updated_at`,
        )
          .bind(auth.user.id, slotKey, r2Key, civName, turn, year, mapName, sizeBytes, updatedAt)
          .run();

        return jsonResponse(request, 200, {
          ok: true,
          save: {
            slotKey,
            civName,
            turn,
            year,
            mapName,
            sizeBytes,
            updatedAt,
          },
        });
      }

      if (method === 'GET') {
        const obj = await env.BUCKET.get(r2Key);
        if (!obj) {
          return errorResponse(request, 404, 'No hay partida guardada en esa ranura.');
        }
        const headers = buildCorsHeaders(request);
        headers.set('Content-Type', 'application/json; charset=utf-8');
        return new Response(obj.body, { status: 200, headers });
      }

      if (method === 'DELETE') {
        await env.BUCKET.delete(r2Key);
        await env.CIV2_DB.prepare('DELETE FROM cloud_saves WHERE user_id = ? AND slot_key = ?')
          .bind(auth.user.id, slotKey)
          .run();
        return jsonResponse(request, 200, { ok: true });
      }

      return errorResponse(request, 405, 'Método no permitido.');
    }

    // --- GET /hall-of-fame ---
    if (method === 'GET' && route === '/hall-of-fame') {
      const mineOnly = url.searchParams.get('mine') === '1';
      let rows = [];

      if (mineOnly) {
        const auth = await authenticate(request, env, ctx);
        if (!auth) {
          return errorResponse(request, 401, 'Inicia sesión para filtrar tus partidas.');
        }
        const res = await env.CIV2_DB.prepare(
          `SELECT h.id, h.user_id, u.username, h.player_name, h.civ_name, h.leader_name,
                  h.color_id, h.victory_kind, h.won, h.score, h.rating_pct, h.rank_title,
                  h.turn, h.year, h.colonists, h.map_name, h.created_at
           FROM hall_of_fame h
           LEFT JOIN users u ON u.id = h.user_id
           WHERE h.user_id = ?
           ORDER BY h.score DESC, h.won DESC, h.turn DESC
           LIMIT 50`,
        )
          .bind(auth.user.id)
          .all();
        rows = res.results || [];
      } else {
        const res = await env.CIV2_DB.prepare(
          `SELECT h.id, h.user_id, u.username, h.player_name, h.civ_name, h.leader_name,
                  h.color_id, h.victory_kind, h.won, h.score, h.rating_pct, h.rank_title,
                  h.turn, h.year, h.colonists, h.map_name, h.created_at
           FROM hall_of_fame h
           LEFT JOIN users u ON u.id = h.user_id
           ORDER BY h.score DESC, h.won DESC, h.turn DESC
           LIMIT 50`,
        ).all();
        rows = res.results || [];
      }

      const entries = rows.map((r) => ({
        id: r.id,
        verified: Boolean(r.user_id),
        username: r.username || null,
        playerName: r.player_name,
        civName: r.civ_name,
        leaderName: r.leader_name,
        colorId: Number(r.color_id),
        victoryKind: r.victory_kind,
        won: Number(r.won) === 1,
        score: Number(r.score),
        ratingPct: Number(r.rating_pct),
        rankTitle: r.rank_title,
        turn: Number(r.turn),
        year: Number(r.year),
        colonists: Number(r.colonists),
        mapName: r.map_name,
        dateIso: r.created_at,
      }));

      return jsonResponse(request, 200, { ok: true, entries });
    }

    // --- POST /hall-of-fame ---
    if (method === 'POST' && route === '/hall-of-fame') {
      const allowed = await checkRateLimit(request, env, 'hof_post', 15, 600);
      if (!allowed) {
        return errorResponse(request, 429, 'Has enviado demasiadas puntuaciones seguidas.');
      }

      const body = await parseJsonBody(request);
      if (body.error) return errorResponse(request, body.status, body.error);

      const auth = await authenticate(request, env, ctx);
      const d = body.data || {};

      const victoryKind = ALLOWED_VICTORY_KINDS.has(d.victoryKind) ? d.victoryKind : 'defeat';
      const won = d.won ? 1 : 0;
      const score = Math.trunc(Number(d.score));
      const ratingPct = Math.trunc(Number(d.ratingPct));
      const turn = Math.trunc(Number(d.turn));
      const year = Math.trunc(Number(d.year));
      const colonists = Math.trunc(Number(d.colonists) || 0);
      const colorId = Math.trunc(Number(d.colorId) || 0);

      if (
        !Number.isFinite(score) || score < 0 || score > 500000 ||
        !Number.isFinite(ratingPct) || ratingPct < 0 || ratingPct > 1000 ||
        !Number.isFinite(turn) || turn < 1 || turn > 2000 ||
        !Number.isFinite(year) || year < -4000 || year > 3000 ||
        !Number.isFinite(colonists) || colonists < 0 || colonists > 100000 ||
        !Number.isFinite(colorId) || colorId < 0 || colorId > 32
      ) {
        return errorResponse(request, 400, 'Valores de puntuación fuera de rango.');
      }

      const playerName = auth
        ? auth.user.displayName
        : sanitizeDisplayName(d.playerName, 'Comandante');
      const civName = sanitizeShortText(d.civName, 'Civilización', 32);
      const leaderName = sanitizeShortText(d.leaderName, 'Líder', 32);
      const rankTitle = sanitizeShortText(d.rankTitle, 'Gobernante', 48);
      const mapName = sanitizeShortText(d.mapName, 'Mapa', 48);
      const createdAt = new Date().toISOString();

      // Deduplicate matching entries
      const dup = await env.CIV2_DB.prepare(
        `SELECT id, user_id, player_name, civ_name, leader_name, color_id, victory_kind, won,
                score, rating_pct, rank_title, turn, year, colonists, map_name, created_at
         FROM hall_of_fame
         WHERE player_name = ? AND civ_name = ? AND turn = ? AND victory_kind = ? AND score = ?
         LIMIT 1`,
      )
        .bind(playerName, civName, turn, victoryKind, score)
        .first();

      if (dup) {
        return jsonResponse(request, 200, {
          ok: true,
          deduplicated: true,
          entry: {
            id: dup.id,
            verified: Boolean(dup.user_id),
            username: auth?.user.username ?? null,
            playerName: dup.player_name,
            civName: dup.civ_name,
            leaderName: dup.leader_name,
            colorId: Number(dup.color_id),
            victoryKind: dup.victory_kind,
            won: Number(dup.won) === 1,
            score: Number(dup.score),
            ratingPct: Number(dup.rating_pct),
            rankTitle: dup.rank_title,
            turn: Number(dup.turn),
            year: Number(dup.year),
            colonists: Number(dup.colonists),
            mapName: dup.map_name,
            dateIso: dup.created_at,
          },
        });
      }

      const entryId = crypto.randomUUID();
      await env.CIV2_DB.prepare(
        `INSERT INTO hall_of_fame (
           id, user_id, player_name, civ_name, leader_name, color_id,
           victory_kind, won, score, rating_pct, rank_title,
           turn, year, colonists, map_name, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          entryId,
          auth ? auth.user.id : null,
          playerName,
          civName,
          leaderName,
          colorId,
          victoryKind,
          won,
          score,
          ratingPct,
          rankTitle,
          turn,
          year,
          colonists,
          mapName,
          createdAt,
        )
        .run();

      return jsonResponse(request, 201, {
        ok: true,
        entry: {
          id: entryId,
          verified: Boolean(auth),
          username: auth?.user.username ?? null,
          playerName,
          civName,
          leaderName,
          colorId,
          victoryKind,
          won: won === 1,
          score,
          ratingPct,
          rankTitle,
          turn,
          year,
          colonists,
          mapName,
          dateIso: createdAt,
        },
      });
    }

    return errorResponse(request, 404, 'Ruta de API no encontrada.');
  } catch (err) {
    console.error('Civ2Web API error:', err);
    return errorResponse(request, 500, 'Error interno del servidor.');
  }
}
