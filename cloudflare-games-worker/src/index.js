// Multi-game Cloudflare Worker in front of a shared R2 bucket (`videotutoriales-games`)
// serving games under `/<game-slug>/...` with cross-origin isolation + Civ2Web Online API (`/civ2web/api/*`).
// Bindings: BUCKET (R2), CIV2_DB (D1), IP_SALT (Secret), env.GAMES_JSON (JSON map: slug -> R2 key prefix), env.DEFAULT_ARGS (optional).

import { handleCiv2WebApi } from './civ2webApi.js';

const TYPES = {
  wasm: 'application/wasm',
  js: 'text/javascript',
  mjs: 'text/javascript',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  mp4: 'video/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  bin: 'application/octet-stream',
  mp: 'application/octet-stream',
  woff2: 'font/woff2',
};

const LONG_MEDIA_EXTS = new Set([
  'mp4',
  'mp3',
  'wav',
  'ogg',
  'webp',
  'png',
  'jpg',
  'glb',
  'gltf',
  'bin',
  'mp',
  'woff2',
]);
const HASHED_ASSET_RE = /^assets\/[^/]+-[A-Za-z0-9_-]{8,}\.(js|css)$/;

const DEFAULT_GAMES = {
  'puesto-avanzado-13': 'puesto-avanzado-13-v1',
};

function getGamesMap(env) {
  if (!env.GAMES_JSON) return DEFAULT_GAMES;
  try {
    const parsed = JSON.parse(env.GAMES_JSON);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch (_) {
    // fallback to DEFAULT_GAMES
  }
  return DEFAULT_GAMES;
}

function baseHeaders(path) {
  const h = new Headers();
  const ext = path.split('.').pop().toLowerCase();
  h.set('Content-Type', TYPES[ext] || 'application/octet-stream');
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Embedder-Policy', 'require-corp');
  h.set('Cross-Origin-Resource-Policy', 'cross-origin');
  if (HASHED_ASSET_RE.test(path)) {
    h.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (LONG_MEDIA_EXTS.has(ext)) {
    h.set('Cache-Control', 'public, max-age=604800, no-transform');
  } else {
    h.set('Cache-Control', 'no-cache, no-transform');
  }
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Accept-Ranges', 'bytes');
  return h;
}

// RFC 9110 12.5.3 Brotli negotiation matching UE's reference worker.js / serve.py
function acceptsBrotli(header) {
  if ((header || '').length > 4096) return false;
  const weights = new Map();
  for (const item of (header || '').split(',')) {
    const [token, ...parameters] = item.split(';');
    const coding = token.trim().toLowerCase();
    if (!coding) continue;
    let quality = 1;
    for (const parameter of parameters) {
      const at = parameter.indexOf('=');
      const name = at < 0 ? parameter : parameter.slice(0, at);
      if (name.trim().toLowerCase() === 'q') {
        const value = at < 0 ? '' : parameter.slice(at + 1).trim();
        quality = Math.min(quality, /^(?:0(?:\.[0-9]{0,3})?|1(?:\.0{0,3})?)$/.test(value) ? Number(value) : 0);
      }
    }
    weights.set(coding, Math.min(quality, weights.get(coding) ?? quality));
  }
  return (weights.has('br') ? weights.get('br') : (weights.get('*') ?? 0)) > 0;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const rawPathname = decodeURIComponent(url.pathname).replace(/\/{2,}/g, '/');

    if (rawPathname === '/civ2web/api' || rawPathname.startsWith('/civ2web/api/')) {
      return handleCiv2WebApi(request, env, ctx);
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405 });
    }

    if (rawPathname === '/' || rawPathname === '') {
      return Response.redirect('https://videotutoriales.com/games/', 302);
    }
    if (rawPathname === '/favicon.ico') {
      return new Response(null, { status: 204, headers: { 'Cache-Control': 'max-age=86400' } });
    }

    const games = getGamesMap(env);
    const trimmed = rawPathname.replace(/^\//, '');
    const slashIdx = trimmed.indexOf('/');

    // Bare `/<slug>` without trailing slash -> 301 to `/<slug>/` so sw.js and relative URLs stay isolated per game
    if (slashIdx < 0) {
      if (Object.prototype.hasOwnProperty.call(games, trimmed)) {
        url.pathname = `/${trimmed}/`;
        return Response.redirect(url.toString(), 301);
      }
      return new Response('Game not found', { status: 404 });
    }

    const slug = trimmed.slice(0, slashIdx);
    if (!Object.prototype.hasOwnProperty.call(games, slug)) {
      return new Response('Game not found', { status: 404 });
    }

    const prefix = String(games[slug]).replace(/\/+$/, '');
    let path = trimmed.slice(slashIdx + 1).replace(/^\//, '');
    if (path === '' || path.endsWith('/')) path += 'index.html';

    if (path === 'index.html' && env.DEFAULT_ARGS && !url.searchParams.has('args')) {
      url.pathname = `/${slug}/index.html`;
      url.searchParams.set('args', env.DEFAULT_ARGS);
      return Response.redirect(url.toString(), 302);
    }

    if (path === '_headers' || path.endsWith('.br')) {
      return new Response(null, { status: 404 });
    }
    if (path === 'favicon.ico') {
      return new Response(null, { status: 204, headers: { 'Cache-Control': 'max-age=86400' } });
    }

    const key = `${prefix}/${path}`;
    const headers = baseHeaders(path);
    const range = request.headers.get('Range');
    const acceptsBr = acceptsBrotli(request.cf?.clientAcceptEncoding ?? request.headers.get('Accept-Encoding'));
    if (!range) headers.set('Vary', 'Accept-Encoding');

    if (!range && acceptsBr) {
      const encoded = request.method === 'HEAD'
        ? await env.BUCKET.head(key + '.br')
        : await env.BUCKET.get(key + '.br');
      if (encoded) {
        headers.set('Content-Encoding', 'br');
        headers.set('ETag', encoded.httpEtag);
        if (request.headers.get('If-None-Match') === encoded.httpEtag) {
          return new Response(null, { status: 304, headers });
        }
        return new Response(request.method === 'HEAD' ? null : encoded.body, {
          status: 200,
          headers,
          encodeBody: 'manual',
        });
      }
    }

    const object = request.method === 'HEAD'
      ? await env.BUCKET.head(key)
      : await env.BUCKET.get(key, range ? { range: request.headers } : {});
    if (!object) {
      return new Response(null, { status: 404, headers });
    }

    headers.set('ETag', object.httpEtag);
    if (!range && request.headers.get('If-None-Match') === object.httpEtag) {
      return new Response(null, { status: 304, headers });
    }
    if (range && object.range) {
      const first = object.range.offset ?? (object.size - object.range.suffix);
      const length = object.range.length ?? (object.size - first);
      headers.set('Content-Range', `bytes ${first}-${first + length - 1}/${object.size}`);
      headers.set('Content-Length', String(length));
      return new Response(object.body, { status: 206, headers });
    }

    headers.set('Content-Length', String(object.size));
    return new Response(request.method === 'HEAD' ? null : object.body, { status: 200, headers });
  },
};
