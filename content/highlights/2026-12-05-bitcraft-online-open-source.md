---
{
  "slug": "bitcraft-online-open-source",
  "date": "2026-12-05",
  "published_at": "2026-12-05T20:16:00Z",
  "source": "MMORPG.com",
  "source_url": "https://www.mmorpg.com/news/bitcraft-online-keeps-promise-to-open-source-nearly-everything-in-the-game-2000139426",
  "topic": "open-source",
  "image": "assets/img/highlights/bitcraft-open-source.webp",
  "es": {
    "title": "BitCraft Online abre su código casi al completo: qué podemos aprender para NPCs generativos con Qwen 4 y qué prohíbe su licencia",
    "summary": "Clockwork Labs publica en GitHub el cliente Unity, el servidor MMORPG en Rust/SpacetimeDB y sus servicios de bots y NPCs bajo Apache 2.0, pero mantiene sus assets artísticos y marca bajo una licencia comunitaria restrictiva.",
    "note": "Lo dejamos apuntado en nuestra hoja de ruta para profundizar más adelante: combinar un mundo persistente local como este con Qwen 4 abre una vía muy prometedora para crear NPCs realmente generativos e interactivos con comportamiento propio, mucho más allá de los diálogos clásicos.",
    "tags": ["BitCraft", "Open Source", "Apache 2.0", "SpacetimeDB", "Qwen 4"]
  },
  "en": {
    "title": "BitCraft Online Open-Sources Nearly Its Entire Stack: Learning Value for Qwen 4 Generative NPCs & Real License Limits",
    "summary": "Clockwork Labs releases the Unity client, Rust/SpacetimeDB MMO server, and bot/NPC services under Apache 2.0 on GitHub—while keeping art assets, world data, and branding under a restrictive community license.",
    "note": "Bookmarked on our roadmap to explore further later: pairing a local persistent world like this with Qwen 4 opens a promising path toward truly generative, interactive NPCs that act autonomously in the world—far beyond classic scripted dialogues.",
    "tags": ["BitCraft", "Open Source", "Apache 2.0", "SpacetimeDB", "Qwen 4"]
  },
  "links": [
    {
      "label_es": "Repositorio BitCraftPublic (GitHub)",
      "label_en": "BitCraftPublic Repo (GitHub)",
      "url": "https://github.com/clockworklabs/BitCraftPublic"
    },
    {
      "label_es": "Motor SpacetimeDB (GitHub)",
      "label_en": "SpacetimeDB Engine (GitHub)",
      "url": "https://github.com/clockworklabs/SpacetimeDB"
    }
  ]
}
---
<!-- ES -->
Clockwork Labs ha cumplido su promesa de publicar en abierto casi toda la pila técnica de **BitCraft Online** en [clockworklabs/BitCraftPublic](https://github.com/clockworklabs/BitCraftPublic): el cliente completo en **Unity (`2022.3.62f2`)**, el servidor MMORPG en **Rust** sobre **SpacetimeDB (`BitCraftServer/`)** y los servicios auxiliares reales de producción (`ApiServer/`, `RelayServer/`, `WorldMapClient/`, `MobMonitorClient/` y `BotClient/`).

### Valor práctico de aprendizaje y NPCs generativos con Qwen 4
- **Un MMO de mundo único ejecutándose en local:** Tener acceso al código real de inventario, crafteo, construcción, economía y sincronización reactiva (`tables` + `reducers` de SpacetimeDB) permite estudiar cómo funciona por dentro un mundo persistente compartido sin microservicios tradicionales.
- **Base experimental para NPCs verdaderamente generativos:** Los módulos `MobMonitorClient/` (comportamiento de NPCs y fauna) y `BotClient/` (bots de prueba conectados al mundo), junto a los SDKs de SpacetimeDB en Python y TypeScript, ofrecen un entorno ideal para conectar modelos locales como **Qwen 4**.
- **Más allá del diálogo preguionizado:** En lugar de limitar un NPC a responder texto en una ventana de diálogo, este tipo de arquitectura orientada a estado y acciones en tiempo real permite experimentar con **agentes autónomos capaces de percibir su entorno, decidir objetivos, recolectar recursos, fabricar objetos, comerciar o reaccionar de forma emergente** ante lo que ocurre en el mundo.

### Limitaciones reales: no se puede reutilizar todo el juego
El titular puede inducir a error porque el repositorio combina **licencias distintas**:
- **Código fuente (`Apache License 2.0`):** Totalmente abierto. Permite estudiar, modificar, redistribuir e incluso crear y publicar proyectos o juegos propios sobre esa base técnica, conservando los avisos de atribución (`NOTICE`).
- **Arte, modelos 3D, audio, datos del mundo y marca (`BITCRAFT-COMMUNITY-LICENSE.md`):** **No son open source.** Queda prohibido redistribuir esos archivos, incluirlos en un juego o mod publicado, usarlos para entrenar modelos de IA, crear clientes modificados para servidores oficiales o montar servidores privados de BitCraft para terceros.
- **Motor `SpacetimeDB` (`BSL 1.1` → `AGPL v3.0`):** Gratuito para tus propios juegos y aplicaciones (incluso comerciales); solo prohíbe ofrecerlo como servicio comercial competidor de base de datos gestionada.

### Uso local de aprendizaje vs. publicar un proyecto propio
- **En tu propio ordenador (aprendizaje y laboratorio):** Puedes descargar, compilar y ejecutar en local el código junto a los assets (sustituyendo o prescindiendo de los paquetes comerciales de Unity Asset Store excluidos) para estudiar su arquitectura, hacer pruebas con bots IA en local o practicar modelado/animación personal sin redistribuir los archivos.
- **Si quieres publicar un proyecto propio (gratis o comercial):** No puedes usar ni un solo asset, dato de mundo, audio o marca de BitCraft. Debes partir **exclusivamente del código Apache 2.0**, construir tus propios recursos (o usar activos libres `CC0`/abiertos) y acreditar correctamente a Clockwork Labs.

<!-- EN -->
Clockwork Labs has followed through on its promise by opening nearly the entire technical stack of **BitCraft Online** in [clockworklabs/BitCraftPublic](https://github.com/clockworklabs/BitCraftPublic): the **Unity (`2022.3.62f2`)** client, the **Rust / SpacetimeDB** MMO server (`BitCraftServer/`), and production helper services (`ApiServer/`, `RelayServer/`, `WorldMapClient/`, `MobMonitorClient/`, and `BotClient/`).

### Practical Learning Value & Generative NPCs with Qwen 4
- **A single-world MMO running locally:** Full access to real-world inventory, crafting, building, economy, and reactive state logic (SpacetimeDB `tables` + `reducers`) makes this a rare reference for studying persistent multiplayer systems without sprawling microservice layers.
- **Sandbox for truly generative NPCs:** `MobMonitorClient/` (NPC & wildlife behavior) and `BotClient/` (automated world bots), combined with SpacetimeDB SDKs for Python and TypeScript, form an ideal testbed for connecting local models like **Qwen 4**.
- **Beyond scripted dialogue boxes:** Rather than restricting NPCs to static text replies, a reactive state-and-action server lets us prototype **autonomous characters that observe world state, choose goals, gather, craft, trade, and adapt dynamically** to players and events.

### Real Limitations: You Cannot Reuse the Whole Game
Headlines can be misleading because the repository splits permissions across **separate licenses**:
- **Source code (`Apache License 2.0`):** Fully open. You may study, modify, redistribute, and even ship original games or tools built on top of the codebase while preserving attribution (`NOTICE`).
- **Art, 3D models, audio, world data, and branding (`BITCRAFT-COMMUNITY-LICENSE.md`):** **Not open source.** You cannot redistribute asset files, bundle them into any published game or mod, train AI models on them, connect modified clients to official servers, or host public/private BitCraft servers for others.
- **`SpacetimeDB` engine (`BSL 1.1` → `AGPL v3.0`):** Free to run for your own games and apps (including commercial projects), restricting only competing managed Database-as-a-Service offerings.

### Local Learning vs. Publishing Your Own Project
- **Locally on your machine (learning & R&D):** You may build and run the code alongside the included assets on your own computer (the repo includes open fallbacks for excluded paid Unity Store packages) to study MMO architecture, prototype local AI agents, or do personal non-commercial practice without redistributing files.
- **When publishing your own project (free or commercial):** You must strip 100% of BitCraft's art, audio, world data, and trademarks. Build strictly on the **Apache 2.0 codebase**, supply your own or `CC0`/open-permission assets, and credit Clockwork Labs properly.
