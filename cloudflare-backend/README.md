# 0utKast Community Backend (Cloudflare Workers + D1)

API gratuita y ligera que da soporte a los dos módulos independientes de `https://videotutoriales.com/`:
1. **Comentarios por noticia** (`/api/comments`) en `posts/*.html` y `highlights/*.html`.
2. **Subportal Foro de Comunidad** (`/api/forum/threads`) en `community/index.html` (sección inicial `general`).

## Pruebas locales

```bash
cd cloudflare-backend
npm install
npm run db:init:local
npm run test:local
```

Para levantarlo manualmente en `http://127.0.0.1:8787`:

```bash
npm run dev
```

## Despliegue en producción (cuenta gratuita de Cloudflare)

1. Inicia sesión con Wrangler:
   ```bash
   npx wrangler login
   ```
2. Crea la base de datos D1 y copia el `database_id` generado en `wrangler.toml`:
   ```bash
   npx wrangler d1 create outkast-community-db
   ```
3. Inicializa las tablas en remoto y configura los secretos:
   ```bash
   npm run db:init:remote
   npx wrangler secret put ADMIN_TOKEN
   npx wrangler secret put IP_SALT
   ```
4. Despliega el Worker:
   ```bash
   npm run deploy
   ```
5. Copia la URL `https://outkast-community.<tu-subdominio>.workers.dev` en `../js/community-config.js` (`apiBase`), ejecuta `python ../scripts/build_site.py` desde la raíz y sube los cambios a GitHub Pages.
