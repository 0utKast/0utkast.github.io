---
{
  "slug": "videotutorial-copiloto-ia-polizas-local",
  "date": "2026-12-15",
  "published_at": "2026-12-15T12:05:00Z",
  "category": "ia-cursos",
  "featured": true,
  "image": "assets/img/videotutorial-copiloto-ia-polizas-local.webp",
  "youtube_es": "j_t8zXbIzb4",
  "youtube_en": null,
  "youtube_trailer": null,
  "es": {
    "title": "Videotutorial 4K60: Construir un Copiloto IA de Soporte y Pólizas en Local (SQL + RAG Híbrido + Whisper CUDA + Ollama)",
    "summary": "Ya público en YouTube en 4K a 60 fps (20:31, en español): construimos y probamos de extremo a extremo una aplicación web funcional que combina backend determinista en SQLite con confirmación Human-in-the-Loop, RAG híbrido (FTS5 + nomic-embed-text + fusión RRF), entrada de voz local con faster-whisper CUDA y cambio en caliente entre Ollama local (qwen3.5:9b vs. qwen4) y proveedores en la nube.",
    "tags": ["Videotutorial 4K60", "IA Local", "Ollama", "RAG Híbrido", "SQLite FTS5", "Whisper CUDA", "FastAPI", "Human-in-the-Loop"]
  },
  "en": {
    "title": "4K60 Video Tutorial (Spanish): Building a Local AI Support & Policy Copilot (SQL + Hybrid RAG + Whisper CUDA + Ollama)",
    "summary": "Now public on YouTube in 4K60 (20:31, Spanish audio with full open-source code and engineering docs on GitHub): end-to-end engineering build combining deterministic SQLite policy accounting and Human-in-the-Loop log drafts, hybrid RAG (FTS5 + nomic-embed-text + RRF fusion), CUDA-accelerated faster-whisper voice transcription, and live switching between local Ollama models (qwen3.5:9b vs. qwen4) and cloud APIs.",
    "tags": ["Video Tutorial", "Local AI", "Ollama", "Hybrid RAG", "SQLite FTS5", "Whisper CUDA", "FastAPI", "Human-in-the-Loop"]
  },
  "links": [
    { "label_es": "Ver Videotutorial 4K60 (YouTube ES)", "label_en": "Watch 4K60 Video Tutorial (YouTube ES)", "url": "https://youtu.be/j_t8zXbIzb4", "primary": true },
    { "label_es": "Código Fuente y Tests en GitHub", "label_en": "Source Code & Tests on GitHub", "url": "https://github.com/0utKast/polizas-ai-mvp" },
    { "label_es": "Diario de Ingeniería (Decisiones y Bugs)", "label_en": "Engineering Diary (Decisions & Bugs)", "url": "https://github.com/0utKast/polizas-ai-mvp/blob/main/DIARIO_INGENIERIA.md" },
    { "label_es": "Guía de Traspaso Windows + CUDA", "label_en": "Windows + CUDA Handoff Guide", "url": "https://github.com/0utKast/polizas-ai-mvp/blob/main/HANDOFF_WINDOWS.md" },
    { "label_es": "Curso Origen: Agentes Locales con Google ADK", "label_en": "Origin Course: Local Agents with Google ADK", "url": "https://www.youtube.com/watch?v=E6S2yg2hpJQ" }
  ]
}
---
<!-- ES -->
Ya puedes ver en abierto en **[YouTube en 4K a 60 fps (`20:31`)](https://youtu.be/j_t8zXbIzb4)** el nuevo videotutorial completo donde diseñamos, programamos y verificamos de extremo a extremo un **Asistente Interno de Bitácoras, Control de Pólizas y Copiloto Técnico** ejecutándose íntegramente en local. La idea arquitectónica genérica parte de un comentario en nuestro [curso de sistemas de agentes locales con Google ADK y Antigravity](https://www.youtube.com/watch?v=E6S2yg2hpJQ) realizado por alguien que conoce a fondo la estructura interna de su empresa y busca incorporar IA generativa con criterio —un ejemplo claro de por qué readaptar infraestructuras complejas a la era agéntica exige el mismo conocimiento profundo del dominio que ya resultaba decisivo en ciencia de datos—. Todas las empresas, pólizas, saldos, bitácoras y notas de voz mostradas en el proyecto son 100 % ficticias y sintéticas.

### Qué construimos y verificamos paso a paso
- **Backend determinista en `SQLite` y confirmación *Human-in-the-Loop* (Fase 1):** separamos las cuentas exactas (`saldo contable - horas comprometidas en servicios pendientes = saldo proyectado`) del razonamiento del LLM para evitar alucinaciones aritméticas o dobles descuentos. El agente redacta cada bitácora técnica como `BORRADOR`, muestra el impacto exacto en la póliza y bloquea cualquier descuento real e indexación hasta que el asesor pulsa **Confirmar y Descontar**.
- **Capa agéntica multi-modelo (`OpenAI-compatible`) y benchmark en RTX 5070 Ti:** comparación medida entre ejecución en Mac (`24 GB`) y Windows (`RTX 5070 Ti` de `16 GB VRAM` + `32 GB RAM`). En GPU pura, `qwen3.5:9b` (`5,6 GB`) alcanza **`116,6 tok/s`** tras `2,9 s` de carga; frente a un modelo híbrido de gran tamaño como `qwen4` (`36 GB`, repartido `63 % CPU / 37 % GPU` a `32,7 tok/s` tras `37,5 s` de carga), con selector en caliente en la interfaz web para alternar también con Gemini, OpenAI u OpenRouter.
- **RAG Híbrido integrado sin bases vectoriales externas (Fase 2):** sobre el propio archivo `SQLite` combinamos búsqueda léxica exacta `FTS5` (para códigos como `CRP20214` o `NOM157` que los *embeddings* suelen diluir) con similitud coseno de `768` dimensiones mediante `nomic-embed-text` y **Fusión por Rango Recíproco (`RRF`)**, indexando de forma automática únicamente las bitácoras confirmadas (nunca los borradores descartados).
- **Voz local acelerada por CUDA con contexto de dominio (Fase 3):** transcripción desde micrófono o archivos `.ogg`/`.wav`/`.mp3` con `faster-whisper` (`float16` en RTX 5070 Ti a **`0,305 s`** en caliente para `10,4 s` de audio, frente a `2,56 s` en CPU), inyectando dinámicamente el catálogo de sistemas, siglas y clientes desde SQLite en `initial_prompt` y con carga automática de DLLs CUDA y respaldo limpio a `cpu/int8` en Windows.
- **Seis bugs reales de ingeniería resueltos y código abierto (`16/16` tests en `pytest`):** documentamos los fallos reales resueltos entre macOS y Windows —timeout `0.0.0.0` vs. `127.0.0.1`, respuestas vacías en modelos razonadores tras llamar herramientas, fechas `"None"` tipadas como texto, decodificación robusta con `FFmpeg` + `PyAV`, carga de `cuBLAS`/`cuDNN` en Windows y reparto VRAM/RAM— junto a referencias técnicas de O'Reilly Learning y todo el código fuente abierto en [`0utKast/polizas-ai-mvp`](https://github.com/0utKast/polizas-ai-mvp).

<!-- EN -->
Now public on **[YouTube in 4K at 60 fps (`20:31`)](https://youtu.be/j_t8zXbIzb4)** *(narrated in **Spanish**, accompanied by complete open-source code, `16/16` passing tests, and full engineering notes on GitHub)* is our end-to-end engineering walkthrough of a **Local Service Log, Policy Control & Technical Support Copilot**. The generic architectural problem stems from a comment on our [Google ADK & Antigravity local agent systems course](https://www.youtube.com/watch?v=E6S2yg2hpJQ) written by an engineer with deep insider knowledge of their company's internal workflows looking to integrate generative AI sensibly—illustrating why retrofitting complex infrastructures for the agentic AI era demands the same deep domain expertise that proved decisive in data science. Every company, policy, balance, log entry, and voice sample in the repository is 100% synthetic and fictitious.

### Core Architecture & Verified Engineering Highlights
- **Deterministic `SQLite` Ledger & Human-in-the-Loop Safeguards (Phase 1):** keeps exact hour arithmetic (`accounted balance - committed pending service hours = projected balance`) strictly outside the LLM to eliminate math drift or double-counting. The agent drafts structured technical logs as `BORRADOR`, previews exact policy impact, and withholds balance deduction and RAG indexing until the human advisor clicks **Confirmar y Descontar**.
- **Multi-Model `OpenAI-compatible` Layer & Live RTX 5070 Ti Benchmark:** real measured comparison moving from macOS (`24 GB` unified memory) to Windows (`RTX 5070 Ti 16 GB VRAM` + `32 GB RAM`): `qwen3.5:9b` (`5.6 GB`, `100% GPU`) sustains **`116.6 tok/s`** after a `2.9 s` load, versus `qwen4` (`36 GB` split `63% CPU / 37% GPU` at `32.7 tok/s`, `37.5 s` load), with hot-swapping in the web UI across Ollama, Gemini, OpenAI, and OpenRouter.
- **Self-Contained Hybrid RAG Inside `SQLite` (Phase 2):** pairs exact `FTS5` lexical matching (essential for verbatim error codes like `CRP20214` or `NOM157`) with `768`-dimension `nomic-embed-text` dense embeddings fused via **Reciprocal Rank Fusion (`RRF`)**, automatically indexing only confirmed service logs while isolating unapproved drafts.
- **CUDA-Accelerated Local Voice Transcription (`faster-whisper` Phase 3):** accepts live microphone capture or `.ogg`/`.wav`/`.mp3` uploads using `float16` on RTX 5070 Ti (**`0.305 s`** warm GPU latency for `10.4 s` of audio vs `2.56 s` CPU), seeded with a dynamic SQLite-backed domain glossary (`initial_prompt`) plus automated Windows `cuBLAS`/`cuDNN` DLL registration and clean `cpu/int8` fallback.
- **Six Real Cross-Platform Bugs Solved & Full Source Open (`16/16` `pytest` suite):** covers every real failure resolved across macOS and Windows—`0.0.0.0` vs. `127.0.0.1` loopback timeouts, empty post-tool replies in reasoning models, `"None"` string dates from tool calls, resilient `FFmpeg`/`PyAV` decoding, Windows CUDA library resolution, and VRAM/RAM model splitting—alongside O'Reilly Learning technical citations in [`0utKast/polizas-ai-mvp`](https://github.com/0utKast/polizas-ai-mvp).
