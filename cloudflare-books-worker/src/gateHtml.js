function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderGateHtml({ nextPath = "/", bookTitle = "", errorMsg = "" } = {}) {
  const safeNext =
    typeof nextPath === "string" && nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/";
  const subtitle = bookTitle
    ? `Acceso privado requerido para leer y escuchar «${bookTitle}».`
    : "Esta colección de Guías de París con audiolibro sincronizado se mantiene en vista privada mientras permanezca en Amazon KDP Select.";

  const errorHtml = errorMsg
    ? `<div class="gate-error" role="alert">${esc(errorMsg)}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <title>Acceso Privado — Guías de París | videotutoriales.com</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Newsreader:opsz,wght@6..72,600;6..72,700&family=Work+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      color-scheme: dark;
      --bg: #0B0F17;
      --surface: #121826;
      --surface-2: #182032;
      --border: #28324A;
      --text: #F1F5F9;
      --muted: #A9B4C7;
      --accent: #D4A039;
      --accent-hover: #E1B14F;
      --danger-bg: rgba(239, 68, 68, 0.14);
      --danger-border: rgba(239, 68, 68, 0.45);
      --danger-text: #FCA5A5;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      background:
        radial-gradient(circle at 20% 15%, rgba(212, 160, 57, 0.12), transparent 42%),
        radial-gradient(circle at 80% 85%, rgba(56, 189, 248, 0.08), transparent 40%),
        var(--bg);
      color: var(--text);
      font-family: "Work Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .gate-card {
      width: min(460px, 100%);
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 32px 28px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.48);
    }
    .gate-kicker {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-family: "JetBrains Mono", monospace;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--accent);
      margin-bottom: 14px;
    }
    h1 {
      margin: 0 0 10px;
      font-family: "Newsreader", Georgia, serif;
      font-size: 1.85rem;
      line-height: 1.15;
    }
    p.desc {
      margin: 0 0 22px;
      color: var(--muted);
      font-size: 0.95rem;
      line-height: 1.55;
    }
    .gate-error {
      margin: 0 0 16px;
      padding: 10px 13px;
      border-radius: 10px;
      background: var(--danger-bg);
      border: 1px solid var(--danger-border);
      color: var(--danger-text);
      font-size: 0.88rem;
      font-weight: 500;
    }
    form { display: flex; flex-direction: column; gap: 12px; }
    label {
      font-size: 0.8rem;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--muted);
    }
    input[type="password"] {
      width: 100%;
      min-height: 46px;
      padding: 0 14px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text);
      font-size: 0.98rem;
      font-family: "JetBrains Mono", monospace;
      outline: none;
    }
    input[type="password"]:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px rgba(212, 160, 57, 0.2);
    }
    button[type="submit"] {
      min-height: 46px;
      border: 0;
      border-radius: 10px;
      background: var(--accent);
      color: #0B0F17;
      font-weight: 700;
      font-size: 0.96rem;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    button[type="submit"]:hover { background: var(--accent-hover); }
    .gate-footer {
      margin-top: 22px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 0.86rem;
    }
    .gate-footer a {
      color: var(--muted);
      text-decoration: none;
      font-weight: 500;
    }
    .gate-footer a:hover { color: var(--text); }
  </style>
</head>
<body>
  <main class="gate-card">
    <span class="gate-kicker">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
        <rect x="3" y="11" width="18" height="10" rx="2"></rect>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
      </svg>
      VISTA PRIVADA · KDP SELECT
    </span>
    <h1>Guías de París</h1>
    <p class="desc">${esc(subtitle)}</p>
    ${errorHtml}
    <form method="post" action="/api/unlock">
      <input type="hidden" name="next" value="${esc(safeNext)}" />
      <label for="accessKeyInput">Clave de acceso</label>
      <input id="accessKeyInput" name="key" type="password" autocomplete="current-password" placeholder="Introduce tu clave privada..." required autofocus />
      <button type="submit">Desbloquear lector y audio</button>
    </form>
    <div class="gate-footer">
      <a href="https://videotutoriales.com/books/">← Volver a Libros</a>
      <span style="color:#6E7A91;font-family:'JetBrains Mono',monospace;font-size:0.75rem">videotutoriales.com</span>
    </div>
  </main>
</body>
</html>`;
}
