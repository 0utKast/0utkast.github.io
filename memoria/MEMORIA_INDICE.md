# Índice de Memoria Persistente — `web_dinamica_github` (`videotutoriales.com`)

- **Repositorio:** `https://github.com/0utKast/0utkast.github.io` (rama pública `master`, URL `https://videotutoriales.com/`)
- **Rama de respaldo histórico:** `archive-old-site`
- **Generador:** `scripts/build_site.py` (lee `content/posts/*.md` y `content/highlights/*.md` + sincroniza GitHub API `users/0utKast/repos`)
- **CLI nueva noticia:** `python scripts/new_post.py --slug <slug> --category <mods|comics|cortos|ia-cursos|herramientas>`
- **CLI noticia destacada:** `python scripts/new_highlight.py --slug <slug> --source "<fuente>" --source-url "<url>" --topic <ia|oreilly|dev|open-source|otros>`
- **Plantilla destacada:** `content/templates/highlight_template.md`
- **Automatización:** `.github/workflows/auto-update.yml` (cron diario + trigger en `content/` y `scripts/`)
- **Hoja de ruta futura (apuntado 2026-12-05):** Explorar creación de NPCs verdaderamente generativos e interactivos combinando Qwen 4 local con arquitectura persistente tipo BitCraftServer/SpacetimeDB (`BotClient` / `MobMonitorClient`, solo código Apache 2.0).
