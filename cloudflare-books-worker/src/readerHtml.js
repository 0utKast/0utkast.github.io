function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderReaderHtml({
  book,
  allBooks = [],
  isAuthenticated = false,
  isPublic = false,
  allowMp3Download = false,
  catalogUpdatedAt = "",
}) {
  const title = book?.es?.title || book?.slug || "Guía de París";
  const volNum = book?.volumeNumber || "";
  const arr = book?.arrondissement || "";
  const manifestFile = book?.manifestPath || `audio/${book.slug.replace("-", "")}_manifest.json`;
  const pdfPages = Number(book?.pagesCount) || 1;
  const showDownload = Boolean(isAuthenticated || allowMp3Download);
  const robotsTag = isPublic
    ? ""
    : '\n  <meta name="robots" content="noindex, nofollow, noarchive" />';

  const volumeOptionsHtml = allBooks
    .map((b) => {
      const sel = b.slug === book.slug ? " selected" : "";
      const label = `Vol. ${b.volumeNumber} — ${(b.es && b.es.shortTitle) || (b.es && b.es.title) || b.slug}`;
      return `<option value="/${esc(b.slug)}/"${sel}>${esc(label)}</option>`;
    })
    .join("");

  const privateBadgeHtml = !isPublic
    ? `<span class="priv-badge" title="Contenido restringido durante KDP Select">VISTA PRIVADA</span>`
    : "";

  const lockBtnHtml = isAuthenticated && !isPublic
    ? `<button type="button" class="btn btn-ghost" id="lockBtn" title="Cerrar sesión privada en este navegador">Salir</button>`
    : "";

  const fullAudioLinkHtml = showDownload && book?.fullAudioPath
    ? `<a class="dl-link dl-link-full" id="downloadFullLink" href="/${esc(book.slug)}/${esc(book.fullAudioPath)}?download=1" download>⬇ Libro completo (MP3)</a>`
    : "";

  const dlLinkHtml = showDownload
    ? `<a class="dl-link" id="downloadLink" href="#" download>⬇ Cap. MP3</a>${fullAudioLinkHtml}`
    : "";

  return `<!DOCTYPE html>
<html lang="es" data-theme="paper">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />${robotsTag}
  <title>${esc(title)} — Lector Web con Audiolibro | videotutoriales.com</title>
  <style>
    :root {
      --bg: #f6f1e7;
      --paper: #ffffff;
      --header-bg: #1e2d3b;
      --header-fg: #f8fafc;
      --sub-bg: #ece4d4;
      --dock-bg: rgba(255, 253, 248, 0.97);
      --slate: #263b4d;
      --accent: #b8860b;
      --accent-hover: #9a6f07;
      --ink: #1e2730;
      --muted: #586470;
      --line: #d6ccba;
      --chip-bg: #ffffff;
      --shadow: 0 10px 30px rgba(24, 38, 52, 0.14);
    }

    html[data-theme="dark"] {
      --bg: #0c111a;
      --paper: #161e2c;
      --header-bg: #111827;
      --header-fg: #f1f5f9;
      --sub-bg: #141c29;
      --dock-bg: rgba(17, 24, 39, 0.97);
      --slate: #e2e8f0;
      --accent: #d4a039;
      --accent-hover: #e5b450;
      --ink: #e2e8f0;
      --muted: #94a3b8;
      --line: #2a3448;
      --chip-bg: #1a2333;
      --shadow: 0 12px 34px rgba(0, 0, 0, 0.45);
    }

    :root {
      --top-h: 118px;
      --bottom-h: 112px;
    }

    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background: var(--bg);
      color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Work Sans", sans-serif;
    }

    body {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }

    .top-curtain {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 25;
      overflow: visible;
      box-shadow: 0 6px 20px rgba(15, 23, 42, 0.18);
      transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      will-change: transform;
    }
    body.top-collapsed .top-curtain {
      transform: translateY(calc(-100% - 42px));
      pointer-events: none;
    }

    header {
      background: var(--header-bg);
      color: var(--header-fg);
      border-bottom: 2px solid var(--accent);
      padding: 9px 14px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 14px;
    }

    .brand-group {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      min-width: 0;
    }

    .back-hub {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      color: #f3dca0;
      text-decoration: none;
      font-size: 12.5px;
      font-weight: 600;
      padding: 5px 9px;
      border-radius: 6px;
      border: 1px solid rgba(243, 220, 160, 0.35);
      background: rgba(255, 255, 255, 0.06);
      white-space: nowrap;
    }
    .back-hub:hover { background: rgba(255, 255, 255, 0.14); }

    .brand {
      display: flex;
      flex-direction: column;
      line-height: 1.15;
      min-width: 0;
    }
    .brand-meta {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-wrap: wrap;
    }
    .brand small {
      font-size: 10.5px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #f0d796;
      font-weight: 600;
    }
    .priv-badge {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      padding: 2px 6px;
      border-radius: 4px;
      background: rgba(212, 160, 57, 0.22);
      border: 1px solid rgba(212, 160, 57, 0.55);
      color: #fde68a;
    }
    .brand strong {
      font-size: 15px;
      font-weight: 700;
      font-family: Georgia, "Hoefler Text", serif;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 340px;
    }

    select#volumeSelect {
      background: rgba(255, 255, 255, 0.11);
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.26);
      border-radius: 6px;
      padding: 5px 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      max-width: 220px;
    }
    select#volumeSelect option { color: #111827; background: #fff; }

    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .btn {
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.24);
      border-radius: 6px;
      padding: 5px 9px;
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
      white-space: nowrap;
    }
    .btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.22);
      border-color: #f0d796;
    }
    .btn:disabled { opacity: 0.4; cursor: default; }
    .btn-ghost { background: transparent; border-color: rgba(255, 255, 255, 0.22); }
    .btn-accent {
      background: var(--accent);
      border-color: var(--accent);
      color: #0f172a;
      font-weight: 700;
    }
    .btn-accent:hover:not(:disabled) {
      background: var(--accent-hover);
      border-color: var(--accent-hover);
      color: #0f172a;
    }

    .page-indicator {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 12.5px;
      color: #e9eef3;
    }
    .page-indicator input {
      width: 52px;
      padding: 4px 5px;
      border-radius: 5px;
      border: 1px solid rgba(255, 255, 255, 0.3);
      background: rgba(255, 255, 255, 0.96);
      color: #1e2d3b;
      text-align: center;
      font-weight: 700;
      font-size: 12.5px;
    }

    .quick-nav {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding: 7px 12px;
      background: var(--sub-bg);
      border-bottom: 1px solid var(--line);
      align-items: center;
      justify-content: center;
      font-size: 12px;
    }
    .quick-nav .label {
      color: var(--muted);
      font-weight: 600;
      margin-right: 3px;
    }
    .chip {
      background: var(--chip-bg);
      color: var(--slate);
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 12px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .chip:hover { border-color: var(--accent); }
    .chip.active {
      background: var(--accent);
      color: #0f172a;
      border-color: var(--accent);
      font-weight: 700;
    }

    main {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: calc(var(--top-h) + 22px) 12px calc(var(--bottom-h) + 26px);
      overflow-x: hidden;
      transition: padding 0.24s cubic-bezier(0.22, 1, 0.36, 1);
    }
    body.top-collapsed main {
      padding-top: 44px;
    }
    body.bottom-collapsed main {
      padding-bottom: 54px;
    }

    /* Collapsible curtain tabs & floating mini pills */
    .curtain-tab {
      position: absolute;
      left: 50%;
      transform: translateX(-50%);
      border: 1.5px solid var(--header-bg);
      background: var(--accent);
      color: #0f172a;
      font-size: 12.5px;
      font-weight: 800;
      letter-spacing: 0.02em;
      padding: 5px 18px;
      cursor: pointer;
      white-space: nowrap;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.34);
      transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
      z-index: 3;
      pointer-events: auto;
    }
    .curtain-tab:hover {
      background: var(--accent-hover);
      color: #0f172a;
    }
    .top-tab-close {
      top: 100%;
      border-top: none;
      border-radius: 0 0 12px 12px;
    }
    .bottom-tab-close {
      bottom: 100%;
      border-bottom: none;
      border-radius: 12px 12px 0 0;
    }
    .btn-curtain {
      background: rgba(212, 160, 57, 0.22);
      border-color: var(--accent);
      color: #fde68a;
      font-weight: 700;
    }
    .btn-curtain:hover:not(:disabled) {
      background: var(--accent);
      border-color: var(--accent);
      color: #0f172a;
    }
    .dock-collapse-btn {
      background: var(--accent);
      color: #0f172a;
      border: 1px solid #8a6406;
      border-radius: 6px;
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease;
    }
    .dock-collapse-btn:hover {
      background: var(--accent-hover);
    }

    .mini-pill {
      position: fixed;
      left: 50%;
      z-index: 35;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: rgba(30, 45, 59, 0.96);
      color: #f8fafc;
      border: 2px solid var(--accent);
      border-radius: 999px;
      padding: 4px 7px;
      box-shadow: 0 6px 22px rgba(15, 23, 42, 0.38);
      backdrop-filter: blur(8px);
      transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
      max-width: calc(100vw - 20px);
    }
    html[data-theme="dark"] .mini-pill {
      background: rgba(17, 24, 39, 0.95);
    }
    .mini-pill-top {
      top: 8px;
      transform: translate(-50%, -140%);
      opacity: 0;
      pointer-events: none;
    }
    body.top-collapsed .mini-pill-top {
      transform: translate(-50%, 0);
      opacity: 1;
      pointer-events: auto;
    }
    .mini-pill-bottom {
      bottom: 8px;
      transform: translate(-50%, 140%);
      opacity: 0;
      pointer-events: none;
    }
    body.bottom-collapsed .mini-pill-bottom {
      transform: translate(-50%, 0);
      opacity: 1;
      pointer-events: auto;
    }
    .mini-btn {
      background: transparent;
      color: #f8fafc;
      border: none;
      border-radius: 999px;
      padding: 4px 9px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: background 0.14s ease, color 0.14s ease;
    }
    .mini-btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.16);
      color: #fde68a;
    }
    .mini-btn:disabled { opacity: 0.4; cursor: default; }
    .mini-btn[hidden], .mini-sep[hidden] { display: none !important; }
    .mini-icon-btn {
      padding: 4px 7px;
      font-size: 14px;
      line-height: 1;
    }
    .mini-play-btn {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: none;
      background: var(--accent);
      color: #0f172a;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .mini-play-btn:hover { background: var(--accent-hover); }
    .mini-sep {
      width: 1px;
      height: 16px;
      background: rgba(255, 255, 255, 0.2);
      flex-shrink: 0;
    }
    .mini-audio-text {
      max-width: 220px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .btn.is-active {
      background: rgba(212, 160, 57, 0.28);
      border-color: #fde68a;
      color: #fde68a;
    }

    .resume-banner {
      max-width: 880px;
      width: 100%;
      background: var(--paper);
      border: 1px solid var(--accent);
      border-left: 4px solid var(--accent);
      border-radius: 8px;
      padding: 9px 14px;
      margin-bottom: 12px;
      font-size: 13px;
      color: var(--ink);
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      box-shadow: var(--shadow);
    }
    .resume-banner.show { display: flex; }
    .resume-actions { display: flex; gap: 8px; align-items: center; }
    .resume-btn {
      background: var(--accent);
      color: #0f172a;
      border: 0;
      border-radius: 6px;
      padding: 5px 11px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .resume-dismiss {
      background: transparent;
      color: var(--muted);
      border: 1px solid var(--line);
      border-radius: 6px;
      padding: 4px 9px;
      font-size: 12px;
      cursor: pointer;
    }

    .status-banner {
      max-width: 880px;
      width: 100%;
      background: #fff8e6;
      border: 1px solid #e2c575;
      border-left: 4px solid var(--accent);
      border-radius: 6px;
      padding: 12px 16px;
      margin-bottom: 14px;
      font-size: 13px;
      color: #4b3a0f;
      display: none;
    }
    .status-banner.error {
      display: block;
      background: #fdf0ed;
      border-color: #e4a99d;
      border-left-color: #a64b2a;
      color: #5b2210;
    }
    .status-banner.info {
      display: block;
    }

    .canvas-wrap {
      background: var(--paper);
      border: 1px solid var(--line);
      box-shadow: var(--shadow);
      border-radius: 5px;
      display: inline-flex;
      justify-content: center;
      align-items: center;
      max-width: 100%;
      touch-action: pan-y pinch-zoom;
    }
    canvas {
      display: block;
      border-radius: 4px;
      max-width: 100%;
      height: auto;
    }

    .audio-dock {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 30;
      overflow: visible;
      background: var(--dock-bg);
      backdrop-filter: blur(10px);
      border-top: 2px solid var(--accent);
      box-shadow: 0 -6px 24px rgba(15, 23, 42, 0.22);
      padding: 9px 14px 12px;
      transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      will-change: transform;
    }
    body.bottom-collapsed .audio-dock {
      transform: translateY(calc(100% + 42px));
      pointer-events: none;
    }

    .dock-inner {
      max-width: 1160px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .dock-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 14px;
    }

    .chapter-select-wrap {
      display: flex;
      align-items: center;
      gap: 7px;
      flex: 1;
      min-width: 220px;
    }
    .chapter-select-wrap label {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--muted);
      white-space: nowrap;
    }
    select#chapterSelect {
      flex: 1;
      max-width: 480px;
      border: 1px solid var(--line);
      background: var(--chip-bg);
      color: var(--slate);
      border-radius: 6px;
      padding: 5px 9px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }

    .dock-opts {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: var(--slate);
    }
    .dock-opts label {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
      font-weight: 500;
    }
    .dock-opts a.dl-link {
      color: var(--slate);
      text-decoration: none;
      font-weight: 600;
      border: 1px solid var(--line);
      background: var(--chip-bg);
      padding: 4px 9px;
      border-radius: 6px;
    }
    .dock-opts a.dl-link:hover { border-color: var(--accent); }
    .dock-opts a.dl-link-full {
      border-color: var(--accent);
      color: var(--ink);
    }

    .dock-controls {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-wrap: nowrap;
    }

    .play-btn {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: none;
      background: var(--accent);
      color: #0f172a;
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .play-btn:hover { background: var(--accent-hover); }

    .skip-btn {
      background: var(--chip-bg);
      color: var(--slate);
      border: 1px solid var(--line);
      border-radius: 6px;
      padding: 5px 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      flex-shrink: 0;
    }
    .skip-btn:hover:not(:disabled) { border-color: var(--accent); }
    .skip-btn:disabled { opacity: 0.4; cursor: default; }

    .scrubber-wrap {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 120px;
    }
    .scrubber-meta {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 11px;
      color: var(--muted);
    }
    .scrubber-meta span:first-child {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    input[type="range"]#scrubber {
      width: 100%;
      accent-color: var(--accent);
      cursor: pointer;
      margin: 0;
    }

    select#speedSelect {
      border: 1px solid var(--line);
      background: var(--chip-bg);
      color: var(--slate);
      border-radius: 6px;
      padding: 5px 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    @media (max-width: 780px) {
      .dock-controls { flex-wrap: wrap; }
      .scrubber-wrap { order: -1; flex-basis: 100%; }
      .brand strong { max-width: 240px; font-size: 14px; }
      .mini-audio-text { max-width: 150px; }
      .curtain-tab { font-size: 11.5px; padding: 4px 14px; }
    }
  </style>
</head>
<body>
  <div class="top-curtain" id="topCurtain">
  <header>
    <div class="brand-group">
      <a class="back-hub" href="https://videotutoriales.com/books/guias-paris/">← Guías de París</a>
      <div class="brand">
        <div class="brand-meta">
          <small>Vol. ${esc(volNum)} · ${esc(arr)}</small>
          ${privateBadgeHtml}
        </div>
        <strong>${esc(title)}</strong>
      </div>
      ${allBooks.length > 1 ? `<select id="volumeSelect" aria-label="Cambiar de volumen">${volumeOptionsHtml}</select>` : ""}
    </div>
    <div class="toolbar">
      <button type="button" class="btn" id="prevPage">← Ant.</button>
      <span class="page-indicator">
        Pág.
        <input type="number" id="pageInput" min="1" max="${pdfPages}" value="1" aria-label="Número de página" />
        <span>/ <span id="pageCount">${pdfPages}</span></span>
      </span>
      <button type="button" class="btn" id="nextPage">Sig. →</button>
      <button type="button" class="btn" id="zoomOut" title="Reducir">−</button>
      <button type="button" class="btn" id="zoomFit" title="Ajustar al ancho">Ajustar</button>
      <button type="button" class="btn" id="zoomPage" title="Encajar la página entera en la pantalla">Pág. entera</button>
      <button type="button" class="btn" id="zoomIn" title="Ampliar">+</button>
      <button type="button" class="btn btn-accent" id="listenPageBtn" title="Salta el audio al inicio de la página visible">Escuchar esta página</button>
      <button type="button" class="btn btn-curtain" id="collapseTopBarBtn" aria-expanded="true" aria-controls="topCurtain" title="Plegar barra superior (tecla T)">▲ Plegar superior</button>
      <button type="button" class="btn btn-ghost" id="toggleAllBtn" title="Plegar o desplegar ambas barras (tecla H)">⤢ Plegar ambas</button>
      <button type="button" class="btn btn-ghost" id="themeBtn" title="Cambiar entre tema papel y oscuro">Tema</button>
      ${lockBtnHtml}
    </div>
  </header>

  <nav class="quick-nav" id="quickNav" aria-label="Historias del barrio">
    <span class="label">Ir a:</span>
    <button type="button" class="chip active" data-page="1">Portada</button>
    <button type="button" class="chip" data-page="2">Sumario</button>
  </nav>
  <button type="button" class="curtain-tab top-tab-close" id="collapseTopBtn" aria-expanded="true" aria-controls="topCurtain" title="Plegar barra superior (tecla T)">▲ Plegar barra superior</button>
  </div>

  <div class="mini-pill mini-pill-top" id="miniTopPill" aria-label="Controles compactos superiores">
    <button type="button" class="mini-btn mini-icon-btn" id="miniPrevPage" title="Página anterior">‹</button>
    <button type="button" class="mini-btn" id="expandTopBtn" aria-expanded="false" aria-controls="topCurtain" title="Desplegar barra superior (tecla T)" style="color:#fde68a;">▼ Mostrar menú · <span id="miniPageLabel">1/${pdfPages}</span></button>
    <button type="button" class="mini-btn mini-icon-btn" id="miniNextPage" title="Página siguiente">›</button>
    <span class="mini-sep" id="miniExpandAllSep" hidden></span>
    <button type="button" class="mini-btn" id="miniExpandAllBtn" title="Desplegar ambas barras (tecla H)" hidden style="color:#fde68a;">⤢ Mostrar ambas</button>
  </div>

  <main>
    <div class="resume-banner" id="resumeBanner" role="status">
      <span id="resumeText"></span>
      <div class="resume-actions">
        <button type="button" class="resume-btn" id="resumeYesBtn">Continuar aquí</button>
        <button type="button" class="resume-dismiss" id="resumeNoBtn">Ignorar</button>
      </div>
    </div>
    <div class="status-banner info" id="statusBanner">Cargando documento PDF y manifiesto de audiolibro…</div>
    <div class="canvas-wrap" id="canvasWrap">
      <canvas id="pdfCanvas"></canvas>
    </div>
  </main>

  <footer class="audio-dock" id="audioDock" aria-label="Reproductor de narración">
    <button type="button" class="curtain-tab bottom-tab-close" id="collapseBottomBtn" aria-expanded="true" aria-controls="audioDock" title="Plegar reproductor de audio (tecla B)">▼ Plegar reproductor</button>
    <div class="dock-inner">
      <div class="dock-top">
        <div class="chapter-select-wrap">
          <label for="chapterSelect">Capítulo:</label>
          <select id="chapterSelect"></select>
        </div>
        <div class="dock-opts">
          <label><input type="checkbox" id="autoFollow" checked /> Seguir página automáticamente</label>
          ${dlLinkHtml}
          <button type="button" class="dock-collapse-btn" id="collapseBottomBarBtn" aria-expanded="true" aria-controls="audioDock" title="Plegar reproductor de audio (tecla B)">▼ Plegar audio</button>
        </div>
      </div>

      <div class="dock-controls">
        <button type="button" class="skip-btn" id="prevChBtn" title="Historia anterior">⏮</button>
        <button type="button" class="play-btn" id="playBtn" title="Reproducir / Pausar">▶</button>
        <button type="button" class="skip-btn" id="nextChBtn" title="Historia siguiente">⏭</button>
        <button type="button" class="skip-btn" id="back15">−15s</button>
        <button type="button" class="skip-btn" id="fwd15">+15s</button>
        <div class="scrubber-wrap">
          <div class="scrubber-meta">
            <span id="nowPlayingLabel">Cargando audiolibro…</span>
            <span><span id="curTime">0:00</span> / <span id="totTime">0:00</span></span>
          </div>
          <input type="range" id="scrubber" min="0" max="100" step="0.1" value="0" aria-label="Progreso del capítulo" />
        </div>
        <select id="speedSelect" title="Velocidad de lectura" aria-label="Velocidad de lectura">
          <option value="0.85">0.85×</option>
          <option value="1" selected>1.0×</option>
          <option value="1.15">1.15×</option>
          <option value="1.25">1.25×</option>
          <option value="1.5">1.5×</option>
        </select>
      </div>
    </div>
    <audio id="audioEl" preload="metadata"></audio>
  </footer>

  <div class="mini-pill mini-pill-bottom" id="miniBottomPill" aria-label="Controles compactos de audio">
    <button type="button" class="mini-play-btn" id="miniPlayBtn" title="Reproducir / Pausar (barra espaciadora)">▶</button>
    <button type="button" class="mini-btn" id="expandBottomBtn" aria-expanded="false" aria-controls="audioDock" title="Desplegar reproductor de audio (tecla B)" style="color:#fde68a;">▲ Mostrar audio · <span class="mini-audio-text" id="miniAudioLabel">H01 · 0:00</span></button>
  </div>

  <script type="module">
    const BOOK_SLUG = ${JSON.stringify(book.slug)};
    const MANIFEST_URL = ${JSON.stringify(manifestFile)};
    const PDF_VERSION = ${JSON.stringify(String(catalogUpdatedAt || ""))};
    const PROGRESS_KEY = "ok_paris_progress_" + BOOK_SLUG;
    const THEME_KEY = "ok_paris_reader_theme";
    const TOP_COLLAPSED_KEY = "ok_paris_ui_top_collapsed";
    const BOTTOM_COLLAPSED_KEY = "ok_paris_ui_bottom_collapsed";

    const topCurtain = document.getElementById("topCurtain");
    const audioDock = document.getElementById("audioDock");
    const collapseTopBtn = document.getElementById("collapseTopBtn");
    const collapseTopBarBtn = document.getElementById("collapseTopBarBtn");
    const expandTopBtn = document.getElementById("expandTopBtn");
    const collapseBottomBtn = document.getElementById("collapseBottomBtn");
    const collapseBottomBarBtn = document.getElementById("collapseBottomBarBtn");
    const expandBottomBtn = document.getElementById("expandBottomBtn");
    const toggleAllBtn = document.getElementById("toggleAllBtn");
    const miniExpandAllBtn = document.getElementById("miniExpandAllBtn");
    const miniExpandAllSep = document.getElementById("miniExpandAllSep");
    const miniPrevPage = document.getElementById("miniPrevPage");
    const miniNextPage = document.getElementById("miniNextPage");
    const miniPageLabel = document.getElementById("miniPageLabel");
    const miniPlayBtn = document.getElementById("miniPlayBtn");
    const miniAudioLabel = document.getElementById("miniAudioLabel");
    const zoomPageBtn = document.getElementById("zoomPage");

    const statusBanner = document.getElementById("statusBanner");
    const resumeBanner = document.getElementById("resumeBanner");
    const resumeText = document.getElementById("resumeText");
    const resumeYesBtn = document.getElementById("resumeYesBtn");
    const resumeNoBtn = document.getElementById("resumeNoBtn");
    const canvas = document.getElementById("pdfCanvas");
    const canvasWrap = document.getElementById("canvasWrap");
    const ctx = canvas.getContext("2d");
    const pageInput = document.getElementById("pageInput");
    const pageCountEl = document.getElementById("pageCount");
    const prevBtn = document.getElementById("prevPage");
    const nextBtn = document.getElementById("nextPage");
    const zoomOutBtn = document.getElementById("zoomOut");
    const zoomInBtn = document.getElementById("zoomIn");
    const zoomFitBtn = document.getElementById("zoomFit");
    const listenPageBtn = document.getElementById("listenPageBtn");
    const themeBtn = document.getElementById("themeBtn");
    const lockBtn = document.getElementById("lockBtn");
    const volumeSelect = document.getElementById("volumeSelect");
    const quickNav = document.getElementById("quickNav");
    const chapterSelect = document.getElementById("chapterSelect");
    const autoFollowEl = document.getElementById("autoFollow");
    const downloadLink = document.getElementById("downloadLink");
    const audioEl = document.getElementById("audioEl");
    const playBtn = document.getElementById("playBtn");
    const prevChBtn = document.getElementById("prevChBtn");
    const nextChBtn = document.getElementById("nextChBtn");
    const back15Btn = document.getElementById("back15");
    const fwd15Btn = document.getElementById("fwd15");
    const scrubber = document.getElementById("scrubber");
    const curTimeEl = document.getElementById("curTime");
    const totTimeEl = document.getElementById("totTime");
    const speedSelect = document.getElementById("speedSelect");
    const nowPlayingLabel = document.getElementById("nowPlayingLabel");

    function showError(msg) {
      statusBanner.className = "status-banner error";
      statusBanner.textContent = msg;
    }

    function hideBanner() {
      statusBanner.className = "status-banner";
      statusBanner.textContent = "";
    }

    function applyTheme(t) {
      const val = t === "dark" ? "dark" : "paper";
      document.documentElement.dataset.theme = val;
      try { localStorage.setItem(THEME_KEY, val); } catch (_) {}
      themeBtn.textContent = val === "dark" ? "Papel" : "Oscuro";
    }
    try {
      applyTheme(localStorage.getItem(THEME_KEY) || "paper");
    } catch (_) {
      applyTheme("paper");
    }
    themeBtn.addEventListener("click", () => {
      applyTheme(document.documentElement.dataset.theme === "dark" ? "paper" : "dark");
    });

    if (volumeSelect) {
      volumeSelect.addEventListener("change", () => {
        if (volumeSelect.value) location.href = volumeSelect.value;
      });
    }

    if (lockBtn) {
      lockBtn.addEventListener("click", async () => {
        try {
          await fetch("/api/lock", { method: "POST", credentials: "same-origin" });
        } catch (_) {}
        location.href = "https://videotutoriales.com/books/";
      });
    }

    let pdfDoc = null;
    let currentPage = 1;
    let basePageWidth = 595.28;
    let basePageHeight = 841.89;
    let zoomFactor = 1.0;
    let fitMode = true;
    let fitPageMode = false;
    let rendering = false;
    let pendingPage = null;
    let manifest = null;
    let activeChapterIdx = 0;
    let scrubbing = false;
    let lastSaveMs = 0;
    let topCollapsed = false;
    let bottomCollapsed = false;

    function measureCurtains() {
      const th = topCurtain ? Math.ceil(topCurtain.getBoundingClientRect().height) : 118;
      const bh = audioDock ? Math.ceil(audioDock.getBoundingClientRect().height) : 112;
      document.documentElement.style.setProperty("--top-h", th + "px");
      document.documentElement.style.setProperty("--bottom-h", bh + "px");
    }

    function syncCurtainUI() {
      document.body.classList.toggle("top-collapsed", topCollapsed);
      document.body.classList.toggle("bottom-collapsed", bottomCollapsed);
      collapseTopBtn.setAttribute("aria-expanded", String(!topCollapsed));
      if (collapseTopBarBtn) collapseTopBarBtn.setAttribute("aria-expanded", String(!topCollapsed));
      expandTopBtn.setAttribute("aria-expanded", String(!topCollapsed));
      collapseBottomBtn.setAttribute("aria-expanded", String(!bottomCollapsed));
      if (collapseBottomBarBtn) collapseBottomBarBtn.setAttribute("aria-expanded", String(!bottomCollapsed));
      expandBottomBtn.setAttribute("aria-expanded", String(!bottomCollapsed));
      const bothCollapsed = topCollapsed && bottomCollapsed;
      miniExpandAllBtn.hidden = !bothCollapsed;
      miniExpandAllSep.hidden = !bothCollapsed;
      toggleAllBtn.classList.toggle("is-active", bothCollapsed);
      toggleAllBtn.textContent = bothCollapsed ? "⤢ Mostrar barras" : "⤢ Plegar ambas";
      try {
        localStorage.setItem(TOP_COLLAPSED_KEY, topCollapsed ? "1" : "0");
        localStorage.setItem(BOTTOM_COLLAPSED_KEY, bottomCollapsed ? "1" : "0");
      } catch (_) {}
      measureCurtains();
      if (fitPageMode && pdfDoc) {
        setTimeout(() => renderPage(currentPage), 60);
      }
    }

    function setTopCollapsed(val) {
      topCollapsed = Boolean(val);
      syncCurtainUI();
    }
    function setBottomCollapsed(val) {
      bottomCollapsed = Boolean(val);
      syncCurtainUI();
    }

    try {
      topCollapsed = localStorage.getItem(TOP_COLLAPSED_KEY) === "1";
      bottomCollapsed = localStorage.getItem(BOTTOM_COLLAPSED_KEY) === "1";
    } catch (_) {}
    syncCurtainUI();

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        measureCurtains();
        if (fitPageMode && pdfDoc) renderPage(currentPage);
      });
      if (topCurtain) ro.observe(topCurtain);
      if (audioDock) ro.observe(audioDock);
    }

    collapseTopBtn.addEventListener("click", () => setTopCollapsed(true));
    if (collapseTopBarBtn) collapseTopBarBtn.addEventListener("click", () => setTopCollapsed(true));
    expandTopBtn.addEventListener("click", () => setTopCollapsed(false));
    collapseBottomBtn.addEventListener("click", () => setBottomCollapsed(true));
    if (collapseBottomBarBtn) collapseBottomBarBtn.addEventListener("click", () => setBottomCollapsed(true));
    expandBottomBtn.addEventListener("click", () => setBottomCollapsed(false));
    toggleAllBtn.addEventListener("click", () => {
      const next = !(topCollapsed && bottomCollapsed);
      topCollapsed = next;
      bottomCollapsed = next;
      syncCurtainUI();
    });
    miniExpandAllBtn.addEventListener("click", () => {
      topCollapsed = false;
      bottomCollapsed = false;
      syncCurtainUI();
    });

    function fmtTime(sec) {
      if (!Number.isFinite(sec) || sec < 0) return "0:00";
      const s = Math.floor(sec);
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      const r = s % 60;
      if (h > 0) return h + ":" + String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
      return m + ":" + String(r).padStart(2, "0");
    }

    function saveProgress(force = false) {
      const now = Date.now();
      if (!force && now - lastSaveMs < 2500) return;
      lastSaveMs = now;
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify({
          page: currentPage,
          chapterIdx: activeChapterIdx,
          time: Number.isFinite(audioEl.currentTime) ? Math.floor(audioEl.currentTime) : 0,
          updatedAt: now,
        }));
      } catch (_) {}
    }

    function loadProgress() {
      try {
        const raw = localStorage.getItem(PROGRESS_KEY);
        if (!raw) return null;
        const p = JSON.parse(raw);
        if (p && Number.isFinite(p.page) && (p.page > 1 || (p.chapterIdx || 0) > 0 || (p.time || 0) > 10)) {
          return p;
        }
      } catch (_) {}
      return null;
    }

    function chapterForPage(pageNum) {
      if (!manifest || !manifest.chapters) return -1;
      return manifest.chapters.findIndex((c) => pageNum >= c.start_page && pageNum <= c.end_page);
    }

    function updateChips() {
      quickNav.querySelectorAll(".chip").forEach((btn) => {
        if (btn.dataset.page) {
          btn.classList.toggle("active", Number(btn.dataset.page) === currentPage);
        } else if (btn.dataset.chIdx !== undefined) {
          const c = manifest && manifest.chapters && manifest.chapters[Number(btn.dataset.chIdx)];
          btn.classList.toggle("active", Boolean(c && currentPage >= c.start_page && currentPage <= c.end_page));
        }
      });
      const ci = chapterForPage(currentPage);
      listenPageBtn.disabled = ci < 0;
      listenPageBtn.title = ci >= 0
        ? "Saltar el audio a la página " + currentPage + " (" + manifest.chapters[ci].id.toUpperCase() + ")"
        : "La portada y el sumario no tienen narración";
    }

    async function renderPage(num) {
      if (!pdfDoc) return;
      if (rendering) {
        pendingPage = num;
        return;
      }
      rendering = true;
      currentPage = Math.max(1, Math.min(num, pdfDoc.numPages));
      pageInput.value = String(currentPage);
      miniPageLabel.textContent = currentPage + "/" + pdfDoc.numPages;
      prevBtn.disabled = currentPage <= 1;
      nextBtn.disabled = currentPage >= pdfDoc.numPages;
      miniPrevPage.disabled = currentPage <= 1;
      miniNextPage.disabled = currentPage >= pdfDoc.numPages;
      zoomFitBtn.classList.toggle("is-active", fitMode && !fitPageMode);
      zoomPageBtn.classList.toggle("is-active", fitPageMode);
      updateChips();

      const page = await pdfDoc.getPage(currentPage);
      const baseVp = page.getViewport({ scale: 1 });
      basePageWidth = baseVp.width;
      basePageHeight = baseVp.height;
      const maxWidth = Math.max(280, Math.min(window.innerWidth - 28, fitPageMode ? window.innerWidth - 32 : 900));
      let scale;
      if (fitPageMode) {
        const topSpace = topCollapsed ? 48 : ((topCurtain ? topCurtain.getBoundingClientRect().height : 118) + 28);
        const botSpace = bottomCollapsed ? 58 : ((audioDock ? audioDock.getBoundingClientRect().height : 112) + 32);
        const availH = Math.max(220, window.innerHeight - topSpace - botSpace);
        scale = Math.min(maxWidth / baseVp.width, availH / baseVp.height);
      } else if (fitMode) {
        scale = maxWidth / baseVp.width;
      } else {
        scale = zoomFactor;
      }
      const vp = page.getViewport({ scale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(vp.width * dpr);
      canvas.height = Math.floor(vp.height * dpr);
      canvas.style.width = Math.floor(vp.width) + "px";
      canvas.style.height = Math.floor(vp.height) + "px";

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      rendering = false;
      saveProgress();

      if (pendingPage !== null) {
        const next = pendingPage;
        pendingPage = null;
        renderPage(next);
      }
    }

    function loadChapter(idx, seekSec = 0, autoPlay = false, jumpPdf = false) {
      if (!manifest || !manifest.chapters || !manifest.chapters.length) return;
      const safeIdx = Math.max(0, Math.min(idx, manifest.chapters.length - 1));
      const ch = manifest.chapters[safeIdx];
      const sameSrc = activeChapterIdx === safeIdx && audioEl.src && audioEl.src.endsWith(ch.src);
      activeChapterIdx = safeIdx;
      chapterSelect.value = String(safeIdx);
      prevChBtn.disabled = safeIdx <= 0;
      nextChBtn.disabled = safeIdx >= manifest.chapters.length - 1;
      if (downloadLink) {
        downloadLink.href = ch.src;
        downloadLink.download = ch.src.split("/").pop();
      }
      totTimeEl.textContent = fmtTime(ch.duration_s);
      const firstNarratedPage = ch.pages && ch.pages[0] ? ch.pages[0].page : ch.start_page;
      nowPlayingLabel.textContent = ch.id.toUpperCase() + " · Página " + firstNarratedPage;
      miniAudioLabel.textContent = ch.id.toUpperCase() + " · " + fmtTime(seekSec);

      if (jumpPdf) {
        renderPage(autoPlay ? firstNarratedPage : ch.start_page);
      }

      if (sameSrc && audioEl.readyState >= 1) {
        audioEl.currentTime = Math.min(seekSec, Math.max(0, audioEl.duration - 0.1));
        audioEl.playbackRate = Number(speedSelect.value);
        if (autoPlay) audioEl.play().catch(() => {});
        return;
      }

      audioEl.src = ch.src;
      audioEl.playbackRate = Number(speedSelect.value);
      audioEl.addEventListener("loadedmetadata", () => {
        totTimeEl.textContent = fmtTime(audioEl.duration);
        scrubber.max = String(audioEl.duration);
        audioEl.currentTime = Math.min(seekSec, Math.max(0, audioEl.duration - 0.1));
        if (autoPlay) audioEl.play().catch(() => {});
      }, { once: true });
    }

    function activeAudioPageAt(t) {
      const ch = manifest && manifest.chapters && manifest.chapters[activeChapterIdx];
      if (!ch || !ch.pages || !ch.pages.length) return null;
      for (let i = ch.pages.length - 1; i >= 0; i--) {
        if (t >= ch.pages[i].start - 0.05) return ch.pages[i].page;
      }
      return ch.pages[0].page;
    }

    playBtn.addEventListener("click", () => {
      if (!audioEl.src) return;
      if (audioEl.paused) audioEl.play().catch(() => {});
      else audioEl.pause();
    });
    miniPlayBtn.addEventListener("click", () => playBtn.click());
    audioEl.addEventListener("play", () => {
      playBtn.textContent = "❚❚";
      miniPlayBtn.textContent = "❚❚";
    });
    audioEl.addEventListener("pause", () => {
      playBtn.textContent = "▶";
      miniPlayBtn.textContent = "▶";
      saveProgress(true);
    });
    audioEl.addEventListener("ended", () => {
      if (manifest && activeChapterIdx < manifest.chapters.length - 1) {
        loadChapter(activeChapterIdx + 1, 0, true, autoFollowEl.checked);
      } else {
        playBtn.textContent = "▶";
        miniPlayBtn.textContent = "▶";
      }
    });
    prevChBtn.addEventListener("click", () => loadChapter(activeChapterIdx - 1, 0, !audioEl.paused, autoFollowEl.checked));
    nextChBtn.addEventListener("click", () => loadChapter(activeChapterIdx + 1, 0, !audioEl.paused, autoFollowEl.checked));
    chapterSelect.addEventListener("change", () => loadChapter(Number(chapterSelect.value), 0, !audioEl.paused, true));
    back15Btn.addEventListener("click", () => { audioEl.currentTime = Math.max(0, audioEl.currentTime - 15); });
    fwd15Btn.addEventListener("click", () => { audioEl.currentTime = Math.min(audioEl.duration || 0, audioEl.currentTime + 15); });
    speedSelect.addEventListener("change", () => { audioEl.playbackRate = Number(speedSelect.value); });

    scrubber.addEventListener("input", () => {
      scrubbing = true;
      curTimeEl.textContent = fmtTime(Number(scrubber.value));
    });
    scrubber.addEventListener("change", () => {
      audioEl.currentTime = Number(scrubber.value);
      scrubbing = false;
      saveProgress(true);
    });

    audioEl.addEventListener("timeupdate", () => {
      const t = audioEl.currentTime;
      if (!scrubbing) {
        scrubber.value = String(t);
        curTimeEl.textContent = fmtTime(t);
      }
      saveProgress();
      const pg = activeAudioPageAt(t);
      const ch = manifest && manifest.chapters && manifest.chapters[activeChapterIdx];
      if (pg !== null && ch) {
        nowPlayingLabel.textContent = ch.id.toUpperCase() + " · Leyendo página " + pg;
        miniAudioLabel.textContent = ch.id.toUpperCase() + " · " + fmtTime(t) + " (p." + pg + ")";
        if (autoFollowEl.checked && pg !== currentPage) {
          renderPage(pg);
        }
      }
    });

    prevBtn.addEventListener("click", () => renderPage(currentPage - 1));
    nextBtn.addEventListener("click", () => renderPage(currentPage + 1));
    miniPrevPage.addEventListener("click", () => renderPage(currentPage - 1));
    miniNextPage.addEventListener("click", () => renderPage(currentPage + 1));
    pageInput.addEventListener("change", () => renderPage(Number(pageInput.value)));
    zoomFitBtn.addEventListener("click", () => { fitMode = true; fitPageMode = false; renderPage(currentPage); });
    zoomPageBtn.addEventListener("click", () => { fitPageMode = true; fitMode = false; renderPage(currentPage); });
    zoomInBtn.addEventListener("click", () => {
      if (fitMode || fitPageMode) {
        fitMode = false;
        fitPageMode = false;
        zoomFactor = parseFloat(canvas.style.width || "700") / basePageWidth;
      }
      zoomFactor = Math.min(2.6, zoomFactor + 0.18);
      renderPage(currentPage);
    });
    zoomOutBtn.addEventListener("click", () => {
      if (fitMode || fitPageMode) {
        fitMode = false;
        fitPageMode = false;
        zoomFactor = parseFloat(canvas.style.width || "700") / basePageWidth;
      }
      zoomFactor = Math.max(0.55, zoomFactor - 0.18);
      renderPage(currentPage);
    });
    listenPageBtn.addEventListener("click", () => {
      const ci = chapterForPage(currentPage);
      if (ci < 0) return;
      const ch = manifest.chapters[ci];
      const match = ch.pages && ch.pages.find((p) => p.page === currentPage);
      loadChapter(ci, match ? match.start : 0, true, false);
    });

    quickNav.querySelectorAll(".chip[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => renderPage(Number(btn.dataset.page)));
    });

    // Touch swipe navigation on mobile
    let touchStartX = null;
    let touchStartY = null;
    canvasWrap.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    canvasWrap.addEventListener("touchend", (e) => {
      if (touchStartX === null || touchStartY === null || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (dx < 0) renderPage(currentPage + 1);
        else renderPage(currentPage - 1);
      }
    }, { passive: true });

    window.addEventListener("resize", () => {
      measureCurtains();
      if (fitMode || fitPageMode) renderPage(currentPage);
    });
    window.addEventListener("keydown", (e) => {
      if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "SELECT")) return;
      if (e.key === "ArrowLeft") renderPage(currentPage - 1);
      else if (e.key === "ArrowRight") renderPage(currentPage + 1);
      else if (e.key === " ") {
        e.preventDefault();
        playBtn.click();
      } else if (e.key === "t" || e.key === "T") {
        setTopCollapsed(!topCollapsed);
      } else if (e.key === "b" || e.key === "B") {
        setBottomCollapsed(!bottomCollapsed);
      } else if (e.key === "h" || e.key === "H") {
        const next = !(topCollapsed && bottomCollapsed);
        topCollapsed = next;
        bottomCollapsed = next;
        syncCurtainUI();
      }
    });

    async function init() {
      try {
        const res = await fetch(MANIFEST_URL, { credentials: "same-origin", cache: "no-cache" });
        if (res.status === 401) {
          location.reload();
          return;
        }
        if (!res.ok) throw new Error("HTTP " + res.status + " al cargar el manifiesto de audio.");
        manifest = await res.json();

        manifest.chapters.forEach((ch, idx) => {
          const opt = document.createElement("option");
          opt.value = String(idx);
          opt.textContent = ch.title + " (" + fmtTime(ch.duration_s) + " · págs. " + ch.start_page + "–" + ch.end_page + ")";
          chapterSelect.appendChild(opt);

          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "chip";
          chip.dataset.chIdx = String(idx);
          chip.textContent = ch.id.toUpperCase() + " · " + fmtTime(ch.duration_s);
          chip.title = ch.title + " (págs. " + ch.start_page + "–" + ch.end_page + ")";
          chip.addEventListener("click", () => {
            renderPage(ch.start_page);
            loadChapter(idx, 0, false, false);
          });
          quickNav.appendChild(chip);
        });

        loadChapter(0, 0, false, false);

        const pdfjsLib = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs");
        pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";

        const pdfUrl = PDF_VERSION
          ? manifest.pdf_url + (manifest.pdf_url.includes("?") ? "&" : "?") + "v=" + encodeURIComponent(PDF_VERSION)
          : manifest.pdf_url;
        const loadingTask = pdfjsLib.getDocument({
          url: pdfUrl,
          withCredentials: true,
        });
        pdfDoc = await loadingTask.promise;
        pageCountEl.textContent = String(pdfDoc.numPages);
        pageInput.max = String(pdfDoc.numPages);
        hideBanner();
        await renderPage(1);

        const saved = loadProgress();
        if (saved) {
          const chName = manifest.chapters[saved.chapterIdx] ? manifest.chapters[saved.chapterIdx].id.toUpperCase() : "H01";
          resumeText.textContent = "Progreso guardado: página " + saved.page + " · " + chName + " (" + fmtTime(saved.time || 0) + ").";
          resumeBanner.classList.add("show");
          resumeYesBtn.onclick = () => {
            resumeBanner.classList.remove("show");
            renderPage(saved.page);
            loadChapter(saved.chapterIdx || 0, saved.time || 0, false, false);
          };
          resumeNoBtn.onclick = () => resumeBanner.classList.remove("show");
        }
      } catch (err) {
        showError("Error al inicializar el lector: " + (err && err.message ? err.message : String(err)));
      }
    }

    init();
  </script>
</body>
</html>`;
}
