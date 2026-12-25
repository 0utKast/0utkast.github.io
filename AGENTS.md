# Normas de Trabajo — Web Dinámica en GitHub (`0utKast Dispatch` / `videotutoriales.com`)

Este repositorio (`C:\Users\educa\Documents\web_dinamica_github`) actúa como **portal central de noticias, lanzamientos y creaciones de 0utKast** en **https://videotutoriales.com/** (`0utkast.github.io` redirige automáticamente).

## 1. Arquitectura Obligatoria del Sitio
- **Fuente única de noticias:** todos los artículos propios viven en `content/posts/YYYY-MM-DD-<slug>.md` con cabecera JSON entre líneas `---` y cuerpo bilingüe separado por `<!-- ES -->` y `<!-- EN -->`.
- **Noticias y enlaces destacados externos (triple capa):** la selección curada (O'Reilly, Hugging Face, feeds) vive en `content/highlights/YYYY-MM-DD-<slug>.md` (plantilla en `content/templates/highlight_template.md`, CLI `python scripts/new_highlight.py ...`) con campo `note` opcional para comentarios de 0utKast; se integra en portada (`index.html`), en su subportal dedicado (`highlights/index.html`) y en cada ficha individual (`highlights/<slug>.html`).
- **Generación estática reproducible:** ejecutar siempre `python scripts/build_site.py` tras añadir o editar un artículo o destacada para regenerar `data/news.json`, `data/highlights.json`, `data/repos_live.json`, `index.html`, `posts/<slug>.html`, `highlights/<slug>.html`, `feed.xml` y `sitemap.xml`.
- **Automatización diaria:** `.github/workflows/auto-update.yml` actualiza automáticamente `data/repos_live.json` con la actividad pública reciente de `0utKast` en GitHub cada día y ante cambios en `content/` o `scripts/`.
- **Respaldo del sitio histórico:** la web original previa a la renovación se conserva intacta en la rama remota `origin/archive-old-site` (y en copia local excluida de Git en `backup_old_site/`).

## 2. Estándar Bilingüe y Visual (`ES` / `EN` · `Dark` / `Paper`)
- Toda noticia nueva debe incluir títulos, resúmenes, etiquetas y cuerpo en **español e inglés**.
- Mantener soporte completo para **Modo Oscuro Editorial** y **Modo Claro Papel** (`>= 4.5:1` contraste), cero emojis como iconos de interfaz (usar SVG limpios), imágenes en `WebP` optimizado (`<= 200 KB` por tarjeta) y cero scroll horizontal en móvil (`375px–1440px`).
- **Prohibido** subir binarios pesados (`.mp4`, `.zip`, `.cbz`) al repositorio Git: los vídeos van embebidos desde YouTube y las descargas pesadas apuntan a Releases de GitHub o Nexus Mods.

## 3. Protocolo Rápido para Publicar Noticias (Agentes Locales / GraviQwen 4)
- **Categorías válidas:** `mods`, `comics`, `cortos`, `juegos`, `libros`, `ia-cursos`, `herramientas`.
- **Flujo en 5 pasos (en PowerShell 5.1, sin `&&` ni `||`):**
  1. **Si hay vídeo de YouTube:** ejecutar `python scripts/fetch_youtube_media.py --url "<URL>" --slug "<slug>"` para obtener el JSON con `video_id`, `title` real y generar `assets/img/<slug>.webp` (`<= 200 KB`).
  2. **Crear plantilla:** `python scripts/new_post.py --slug "<slug>" --category "<cat>" --title-es "..." --title-en "..." --image "assets/img/<slug>.webp" --youtube-es "<ID>" --no-build` (admitidos también `--youtube-en`, `--youtube-trailer`, `--date` y `--featured`; referencia completa en `content/templates/post_template.md`).
  3. **Redactar en UTF-8 puro (sin mojibake):** editar `content/posts/YYYY-MM-DD-<slug>.md` completando `summary`, `tags`, `links` (enlace principal con `"primary": true` e incluir siempre `https://videotutoriales.com/`) y cuerpo `<!-- ES -->` / `<!-- EN -->` con párrafo de apertura, subtítulo `### ...` y lista con viñetas.
  4. **Compilar y verificar:** ejecutar `python scripts/build_site.py` (`exit_code == 0`, sin errores de mojibake ni JSON) y confirmar que existe `posts/<slug>.html`.
  5. **Revisar sin publicar solo:** comprobar `git status --short`; **nunca ejecutar `git push` sin confirmación expresa del usuario**. Para ensayos o demos, trabajar siempre en una rama temporal (ej. `prueba-graviqwen`).
- **Destacadas externas:** seguir `content/templates/highlight_template.md` y usar `python scripts/new_highlight.py ...` (campo `note` para comentarios de 0utKast).

## 4. Memoria Persistente
- Índice de memoria técnica del proyecto: [`memoria/MEMORIA_INDICE.md`](memoria/MEMORIA_INDICE.md).
