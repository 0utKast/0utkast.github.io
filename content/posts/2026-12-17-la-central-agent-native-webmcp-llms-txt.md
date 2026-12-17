---
{
  "slug": "la-central-agent-native-webmcp-llms-txt",
  "date": "2026-12-17",
  "published_at": "2026-12-17T04:45:00Z",
  "category": "ia-cursos",
  "featured": true,
  "image": "assets/img/la-central-webmcp-agent-native.webp",
  "youtube_es": null,
  "youtube_en": null,
  "youtube_trailer": null,
  "es": {
    "title": "La Central entra en modo Agent-Native: añadimos soporte experimental WebMCP y el índice /llms.txt",
    "summary": "Siguiendo el debate abierto por Vercel sobre WebMCP, dotamos a videotutoriales.com de una capa experimental de solo lectura vía document.modelContext (6 herramientas MCP tipadas) junto a un índice automático /llms.txt para agentes CLI y modelos locales como GraviQwen 4, sin backend ni impacto para visitantes.",
    "tags": ["WebMCP", "llms.txt", "Agentes IA", "MCP", "GitHub Pages", "Estándares Web"]
  },
  "en": {
    "title": "La Central Goes Agent-Native: Experimental WebMCP Tools and Auto-Generated /llms.txt Now Live",
    "summary": "Inspired by Vercel's WebMCP engineering breakdown, videotutoriales.com now exposes 6 read-only structured tools through browser-native document.modelContext alongside an auto-built /llms.txt Markdown index for HTTP, CLI, and local agents like GraviQwen 4—100% static and zero-overhead for human visitors.",
    "tags": ["WebMCP", "llms.txt", "AI Agents", "MCP", "GitHub Pages", "Web Standards"]
  },
  "links": [
    { "label_es": "Ver índice /llms.txt", "label_en": "Inspect /llms.txt Index", "url": "https://videotutoriales.com/llms.txt", "primary": true },
    { "label_es": "Código WebMCP (js/webmcp.js)", "label_en": "WebMCP Source (js/webmcp.js)", "url": "https://github.com/0utKast/0utkast.github.io/blob/master/js/webmcp.js" },
    { "label_es": "Artículo de referencia en Vercel", "label_en": "Reference Article on Vercel", "url": "https://vercel.com/blog/making-the-web-agent-native-with-webmcp" },
    { "label_es": "Repositorio de La Central (GitHub)", "label_en": "La Central Repository (GitHub)", "url": "https://github.com/0utKast/0utkast.github.io" }
  ]
}
---
<!-- ES -->
A raíz de analizar en profundidad la propuesta publicada por Vercel ([*Making the web agent-native with WebMCP*](https://vercel.com/blog/making-the-web-agent-native-with-webmcp)), hemos decidido convertir **La Central ([`https://videotutoriales.com/`](https://videotutoriales.com/))** en un **laboratorio vivo de investigación sobre cómo readaptar sitios web para la era de los agentes de IA**.

### Por qué añadir WebMCP sin riesgos hoy
Aunque **WebMCP** (`W3C Web Machine Learning Community Group`) se encuentra todavía en fase experimental / *Origin Trial* de Chrome (`149+`) y *flags* de pruebas (`chrome://flags/#enable-webmcp-testing`), integrarlo de forma defensiva en un portal estático **no introduce ningún problema ni penalización**:
- **Degradación progresiva limpia:** Si el navegador no implementa `document.modelContext` (o `navigator.modelContext` en borradores previos), [`js/webmcp.js`](https://github.com/0utKast/0utkast.github.io/blob/master/js/webmcp.js) termina al instante sin errores ni descargas adicionales.
- **Carga diferida (`lazy`) real:** Ninguno de los JSON estáticos de La Central se solicita mientras un visitante humano navega; solo se leen bajo demanda cuando un agente invoca una herramienta.
- **Cero escritura ni superficie de abuso:** Las `6` herramientas expuestas llevan `readOnlyHint: true` y consultan únicamente catálogos públicos estáticos en JSON.

### Arquitectura en dos capas: `WebMCP` + `/llms.txt`
1. **Capa de navegador (`document.modelContext` vía `js/webmcp.js`):** Registra `6` herramientas tipadas con *JSON Schema* en todas las páginas de La Central:
   - `search_dispatches`: búsqueda cronológica filtrada por texto, categoría e idioma (`ES`/`EN`).
   - `get_dispatch`: lectura completa en texto limpio de cualquier noticia o destacada por `slug`.
   - `list_4k_shorts`: catálogo completo de la [Sala de Cortos 4K](https://videotutoriales.com/shorts/) con duraciones, enlaces a YouTube, cómics y mods.
   - `list_comics`: biblioteca completa de [0utKast Comics](https://videotutoriales.com/comics/) con visor online y descargas `PDF`/`CBZ`.
   - `list_books_and_games`: catálogo de la serie ilustrada de París ([Libros](https://videotutoriales.com/books/)) y títulos 3D WebGPU ([Juegos](https://videotutoriales.com/games/)).
   - `list_github_repos`: consulta del radar de repositorios públicos de `0utKast`.
2. **Capa HTTP inmediata ([`/llms.txt`](https://videotutoriales.com/llms.txt)):** Porque los agentes de terminal, IDEs y modelos locales como **GraviQwen 4** consultan por HTTP sin ejecutar JavaScript en un navegador completo, el generador del sitio compila automáticamente `https://videotutoriales.com/llms.txt` en cada publicación y en la sincronización diaria con un mapa Markdown estructurado del portal.

### Cómo comprobarlo tú mismo y próximos pasos
Puedes abrir las herramientas de desarrollador en cualquier página de `https://videotutoriales.com/` y evaluar **`window.__OUTKAST_WEBMCP__`** en la consola para inspeccionar los `6` esquemas publicados y si tu navegador ofrece `document.modelContext` activo (por ejemplo habilitando `chrome://flags/#enable-webmcp-testing` en Chrome). A medida que madure la especificación del W3C y aparezcan nuevos clientes compatibles, iremos ampliando y afinando esta capa en el sitio.

<!-- EN -->
Following a closer look at Vercel's engineering post ([*Making the web agent-native with WebMCP*](https://vercel.com/blog/making-the-web-agent-native-with-webmcp)), we have decided to turn **La Central ([`https://videotutoriales.com/`](https://videotutoriales.com/))** into a **live research testbed for adapting real websites to the AI-agent era**.

### Why Adding WebMCP Today Is Zero-Risk
Even though **WebMCP** (incubated in the W3C Web Machine Learning Community Group) is currently in Chrome's Origin Trial (`149+`) and developer flag stage (`chrome://flags/#enable-webmcp-testing`), adding it defensively to a static GitHub Pages portal carries **zero operational risk**:
- **Clean progressive enhancement:** On browsers without `document.modelContext` (or earlier draft `navigator.modelContext`), [`js/webmcp.js`](https://github.com/0utKast/0utkast.github.io/blob/master/js/webmcp.js) exits immediately without throwing errors or modifying the UI.
- **Zero extra network cost for humans:** Static JSON feeds are fetched lazily and cached only if an AI agent invokes one of the registered tools.
- **Strictly read-only surface:** All `6` exposed tools declare `readOnlyHint: true` and query immutable static JSON endpoints—zero mutations, zero auth leakage, and no comment/forum write surface.

### Dual-Layer Design: Browser `WebMCP` + HTTP `/llms.txt`
1. **Browser Layer (`document.modelContext` via `js/webmcp.js`):** Registers `6` JSON-Schema-typed tools across every page and article on `videotutoriales.com`:
   - `search_dispatches`: paginated, bilingual (`ES`/`EN`) chronological search across news and highlights.
   - `get_dispatch`: fetches full metadata, links, and plain-text article body by `slug`.
   - `list_4k_shorts`: queries the [4K Animated Shorts Theater](https://videotutoriales.com/shorts/) with exact durations, cinema deep links, YouTube URLs, companion comics, and mods.
   - `list_comics`: queries [0utKast Comics](https://videotutoriales.com/comics/) with online reader URLs and `PDF`/`CBZ` downloads.
   - `list_books_and_games`: exposes the Paris illustrated book series ([Books](https://videotutoriales.com/books/)) and browser WebGPU titles ([Games](https://videotutoriales.com/games/)).
   - `list_github_repos`: filters `0utKast`'s live public GitHub repository radar.
2. **Immediate HTTP Layer ([`/llms.txt`](https://videotutoriales.com/llms.txt)):** Because CLI agents, IDEs, and local runners like **GraviQwen 4** fetch URLs over HTTP without executing browser JavaScript, our static builder automatically regenerates `https://videotutoriales.com/llms.txt` on every post and daily sync with a structured Markdown index of portals, works, JSON feeds, and recent dispatches.

### How to Inspect It Yourself
Open browser DevTools on any page of `https://videotutoriales.com/` and inspect **`window.__OUTKAST_WEBMCP__`** in the console to verify all `6` tool schemas and live `document.modelContext` detection (or test active registration in Chrome with `chrome://flags/#enable-webmcp-testing`). As the W3C specification and browser agent clients evolve, we will continue tracking their maturity and iterating live on La Central.
