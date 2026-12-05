# Índice de Memoria Persistente — `web_dinamica_github` (`0utkast.github.io`)

- **Repositorio:** `https://github.com/0utKast/0utkast.github.io` (rama pública `master`, URL `https://0utkast.github.io/`)
- **Rama de respaldo histórico:** `archive-old-site`
- **Generador:** `scripts/build_site.py` (lee `content/posts/*.md` + sincroniza GitHub API `users/0utKast/repos`)
- **CLI nueva noticia:** `python scripts/new_post.py --slug <slug> --category <mods|comics|cortos|ia-cursos|herramientas>`
- **Automatización:** `.github/workflows/auto-update.yml` (cron diario + trigger en `content/` y `scripts/`)
