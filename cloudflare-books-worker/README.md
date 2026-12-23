# `videotutoriales-books-host` — Lector Web Privado de las Guías de París

Cloudflare Worker + R2 (`videotutoriales-books`) que aloja los PDFs optimizados (`libro_web.pdf`), manifiestos de sincronización (`barrioN_manifest.json`), audiolibros MP3 y portadas `cover.webp` de la colección *Guía de París* en `https://libros.videotutoriales.com/`.

## Arquitectura de privacidad (KDP Select)
- **GitHub limpio:** ningún binario (`.pdf`, `.mp3`, `.webp` de borradores) ni metadato de volúmenes no publicados entra en `0utKast/0utkast.github.io`.
- **Protección real en servidor:** mientras `PUBLIC_ACCESS = "false"` y `PUBLIC_BOOKS_JSON = "[]"`, todas las rutas del lector, PDFs, manifiestos y MP3s responden `401` sin cookie `ok_books_session` válida o cabecera `Authorization: Bearer <ACCESS_KEY>`.
- **Anti-indexación:** `X-Robots-Tag: noindex, nofollow, noarchive` y `/robots.txt` con `Disallow: /`.

## Comandos habituales

### Desplegar el Worker
```powershell
cd C:\Users\educa\Documents\web_dinamica_github\cloudflare-books-worker
..\cloudflare-backend\node_modules\.bin\wrangler.cmd deploy
```

### Cambiar la clave privada de acceso
```powershell
cd C:\Users\educa\Documents\web_dinamica_github\cloudflare-books-worker
..\cloudflare-backend\node_modules\.bin\wrangler.cmd secret put ACCESS_KEY
```

### Sincronizar libros hacia R2 (incremental por SHA-256)
```powershell
python C:\Users\educa\Documents\web_dinamica_github\cloudflare-books-worker\scripts\sync_paris_books.py
# Simulación:
python C:\Users\educa\Documents\web_dinamica_github\cloudflare-books-worker\scripts\sync_paris_books.py --dry-run
# Solo un barrio (ej. futuro barrio 9):
python C:\Users\educa\Documents\web_dinamica_github\cloudflare-books-worker\scripts\sync_paris_books.py --only barrio-7
```

## Cómo hacer públicos volúmenes individuales o toda la colección (cuando acabe KDP Select)

### Opción A: Publicar solo algunos volúmenes (ej. Barrio 1 y Barrio 2)
1. En `cloudflare-books-worker/wrangler.toml`:
   ```toml
   PUBLIC_BOOKS_JSON = "[\"barrio-1\",\"barrio-2\"]"
   ```
   y ejecutar `wrangler deploy`.
2. En `content/books.json`, poner `"public": true` en `parisWebGuides` si deseas mostrar el enlace público en `/books/` e indexar `/books/guias-paris/`.

### Opción B: Publicar toda la colección a la vez
1. En `cloudflare-books-worker/wrangler.toml`:
   ```toml
   PUBLIC_ACCESS = "true"
   ALLOW_PUBLIC_MP3_DOWNLOAD = "true" # opcional si quieres ofrecer descarga directa MP3
   ```
   y ejecutar `wrangler deploy`.
2. En `content/books.json`:
   ```json
   "parisWebGuides": {
     "public": true,
     "workerBaseUrl": "https://libros.videotutoriales.com",
     "subpageUrl": "guias-paris/index.html"
   }
   ```
3. Regenerar y subir la web:
   ```powershell
   python scripts/build_site.py
   git add -A && git commit -m "feat(books): publish Paris web guides" && git push origin master
   ```
