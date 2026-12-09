# 0utKast Dispatch — Centro Dinámico de Noticias y Creaciones

🌐 **Web en vivo:** [https://videotutoriales.com/](https://videotutoriales.com/)  
📡 **Feed RSS:** [https://videotutoriales.com/feed.xml](https://videotutoriales.com/feed.xml)  
📚 **Portal de Cómics:** [https://videotutoriales.com/comics/](https://videotutoriales.com/comics/)  
🕰️ **Respaldo de la web anterior:** rama [`archive-old-site`](https://github.com/0utKast/0utkast.github.io/tree/archive-old-site)

---

## Cómo funciona la arquitectura dinámica en GitHub Pages

1. **Publicaciones en Markdown (`content/posts/`):** cada noticia o lanzamiento se guarda en un archivo `.md` bilingüe (`<!-- ES -->` y `<!-- EN -->`) con portada WebP y enlaces a YouTube, Nexus Mods, GitHub o el lector de cómics.
2. **Radar en vivo de GitHub (`GitHub Actions`):** el flujo [`.github/workflows/auto-update.yml`](.github/workflows/auto-update.yml) consulta automáticamente la API pública de GitHub cada día (y al hacer `push`) para actualizar el directorio vivo de repositorios y reconstruir el portal estático.
3. **Generación automática de páginas SEO, RSS y Sitemap:** `python scripts/build_site.py` genera la portada, cada artículo individual (`posts/<slug>.html` con vídeo YouTube embebido), `data/news.json`, `feed.xml` y `sitemap.xml`.

## Publicar una noticia nueva en 1 comando

```powershell
python scripts/new_post.py --slug mi-nuevo-lanzamiento --category mods --title-es "Título en Español" --title-en "English Title"
```

Después de editar `content/posts/YYYY-MM-DD-mi-nuevo-lanzamiento.md`, ejecuta:

```powershell
python scripts/build_site.py
git add -A ; git commit -m "news: mi-nuevo-lanzamiento" ; git push origin master
```
