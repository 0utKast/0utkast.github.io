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

## 3. Memoria Persistente
- Índice de memoria técnica del proyecto: [`memoria/MEMORIA_INDICE.md`](memoria/MEMORIA_INDICE.md).
