---
{
  "slug": "strata-qwen4-compressed-mac",
  "date": "2026-12-08",
  "published_at": "2026-12-08T10:35:00Z",
  "source": "Superpower Daily / Strata",
  "source_url": "https://superpowerdaily.com/posts/strata-releases-compressed-qwen4-builds-for-smaller-memory-computers",
  "topic": "ia",
  "image": "assets/img/highlights/strata-qwen4-compressed.webp",
  "es": {
    "title": "Strata lanza packs comprimidos de Qwen 4 para Mac (16 GB+) y GPUs desde 6 GB: qué gana, qué cuesta en disco y cómo encaja con GraviQwen 4",
    "summary": "Strata publica tres builds QAT de Qwen4-35B-A3B bajo Apache 2.0 (Compact 11,49 GB, Balanced 22,64 GB y Ultra 28,08 GB) más su tabla PLE de 11,52 GB fuera de VRAM, con motor Metal nativo para Apple Silicon y API compatible con OpenAI.",
    "note": "A raíz de la consulta que nos hicisteis ayer sobre cómo adaptar GraviQwen 4 a Mac y reducir los requisitos de memoria de Qwen 4, este lanzamiento de Strata encaja como anillo al dedo: gracias a su motor Metal nativo para Apple Silicon (desde 16 GB) y su API local compatible con OpenAI, abre una vía muy práctica para conectar y usar GraviQwen 4 tanto en Mac como en PCs con menos VRAM (6–12 GB) sin tener que reescribir el motor de inferencia.",
    "tags": ["Strata", "Qwen 4", "GraviQwen 4", "Apple Silicon", "IA Local"]
  },
  "en": {
    "title": "Strata Releases Compressed Qwen 4 Packs for Mac (16 GB+) & 6 GB+ GPUs: Real Disk Footprint, Quality Tradeoffs & GraviQwen 4 Fit",
    "summary": "Strata ships three QAT builds of Qwen4-35B-A3B under Apache 2.0 (Compact 11.49 GB, Balanced 22.64 GB, Ultra 28.08 GB) plus an 11.52 GB off-VRAM PLE lookup table, native Apple Silicon Metal engine, and OpenAI-compatible local API.",
    "note": "Following yesterday's community question about adapting GraviQwen 4 to Mac and shrinking Qwen 4's memory footprint, Strata's release fits right in: with its native Apple Silicon Metal engine (starting at 16 GB unified memory) and OpenAI-compatible local API, it offers a very practical path to run and connect GraviQwen 4 on Macs and lower-VRAM PCs (6–12 GB) without rewriting the inference engine.",
    "tags": ["Strata", "Qwen 4", "GraviQwen 4", "Apple Silicon", "Local AI"]
  },
  "links": [
    {
      "label_es": "Packs Qwen4-35B-A3B-Strata (Hugging Face)",
      "label_en": "Qwen4-35B-A3B-Strata Packs (Hugging Face)",
      "url": "https://huggingface.co/strata-engine/Qwen4-35B-A3B-Strata"
    },
    {
      "label_es": "Motor Strata — Windows / Linux / Mac (GitHub)",
      "label_en": "Strata Engine — Windows / Linux / Mac (GitHub)",
      "url": "https://github.com/Niko1221/Strata"
    },
    {
      "label_es": "Guía oficial de Strata en Mac (Metal)",
      "label_en": "Official Strata Mac (Metal) Guide",
      "url": "https://github.com/Niko1221/Strata/blob/main/docs/MAC.md"
    },
    {
      "label_es": "Proyecto relacionado: GraviQwen 4 en La Central",
      "label_en": "Related Project: GraviQwen 4 on La Central",
      "url": "https://videotutoriales.com/posts/graviqwen4-agente-local.html"
    }
  ]
}
---
<!-- ES -->
El motor open source **[Strata](https://github.com/Niko1221/Strata)** (licencia MIT, `v0.2.26+`) ha publicado en Hugging Face tres builds comprimidas de **`Qwen4-35B-A3B`** ([`strata-engine/Qwen4-35B-A3B-Strata`](https://huggingface.co/strata-engine/Qwen4-35B-A3B-Strata), licencia Apache 2.0) optimizadas con *quantization-aware training* (QAT) para ejecutar Qwen 4 en equipos con memoria más reducida, tanto en PC (Windows/Linux) como en Mac Apple Silicon.

### Tres packs comprimidos (QAT) para hardware doméstico
En lugar de cuantizar todos los pesos por igual, Strata asigna mayor precisión a los expertos más frecuentes y a las capas inicial y final, manteniendo una pequeña guía interna (`~0,16 GiB`) para precargar desde RAM o SSD los expertos necesarios:
- **Compact (`11,49 GB` · GPU recomendada `12 GB`):** coincidencia del `89,3 %` en el primer token frente al modelo BF16 original y `3,69 %` de desvío en palabras seguras (media de `2,13` bits por experto, con un `64,1 %` comprimido a `1,81` bits).
- **Balanced (`22,64 GB` · GPU recomendada `24 GB`):** coincidencia del `96,8 %` y solo `0,13 %` de desvío en palabras seguras (`4,85` bits de media).
- **Ultra (`28,08 GB` · GPU recomendada `32 GB`):** coincidencia del `97,6 %` y apenas `0,04 %` de desvío en palabras seguras (`6,21` bits de media).
- **Umbral mínimo real:** los tres packs pueden arrancar desde una **GPU de `6 GB` de VRAM** o un **Mac Apple Silicon de `16 GB`**, con una caché KV muy contenida (`~0,32 GiB` para `32K` tokens).

### La letra pequeña del tamaño en disco y la calidad
- **La tabla PLE es obligatoria (`+11,52 GB` adicionales):** todos los packs requieren **`Qwen4-35B-A3B-PLE-Q4.gguf` (`11,52 GB`)** —o **`PLE-Q8_0.gguf` (`21,76 GB`)** si sobra RAM—. Lo positivo es que **no consume VRAM de la GPU** (se lee fila a fila desde RAM o SSD), pero en disco `Compact` + `PLE-Q4` suman **`~23 GB`** reales (más los módulos opcionales `MTP.strata` de `0,38 GB` y `Vision.strata` de `0,89 GB`).
- **Compromiso de calidad en `Compact`:** mientras `Balanced` y `Ultra` se mantienen muy cerca del modelo completo, en la batería oficial de 36 prompts (`5.760` tokens) `Compact` bajó al `75,62 %` en su prompt más difícil. Para un agente de programación como **GraviQwen 4** (que genera llamadas a herramientas y JSON estricto), `Compact` sirve para entrar en poca memoria, pero `Balanced` ofrece mucha mayor fiabilidad.

### Requisitos reales en Mac (`Apple Silicon` + `Metal`)
- **Solo Apple Silicon (`M1` o posterior):** Strata incluye instalador `.dmg` nativo con motor **Metal** (`docs/MAC.md`), pero **no funciona en Macs Intel**. Requiere **macOS 15 o superior** y que los archivos estén en el **SSD interno**.
- **Diferencia entre macOS 15 y macOS 26:** en macOS 15 el *prefill* (lectura inicial del prompt) es **~10× más lento** (`~60` frente a `635 tok/s`) porque las primitivas rápidas de Metal solo están disponibles desde macOS 26, aunque la velocidad de generación de respuesta sí se mantiene equivalente.
- **Streaming en Macs de `16–64 GB`:** si el pack no cabe entero en memoria unificada, Strata lee los expertos desde el SSD por demanda y desactiva el *drafter* MTP por debajo de `96 GB`, ofreciendo respuestas coherentes a menor velocidad.

### Encaje práctico con GraviQwen 4
Como **Strata** expone una **API local compatible con OpenAI y Anthropic** (`strata launch` / app de escritorio), puede conectarse directamente como motor de inferencia para **[GraviQwen 4](https://videotutoriales.com/posts/graviqwen4-agente-local.html)**. Esto abre una ruta realista para llevar la experiencia de GraviQwen 4 a **Mac Apple Silicon (`16 GB+`)** y **PCs con `6–12 GB` de VRAM** adaptando únicamente la capa de lanzamiento y entorno del sistema en la app.

<!-- EN -->
The open-source engine **[Strata](https://github.com/Niko1221/Strata)** (MIT license, `v0.2.26+`) has released three compressed builds of **`Qwen4-35B-A3B`** on Hugging Face ([`strata-engine/Qwen4-35B-A3B-Strata`](https://huggingface.co/strata-engine/Qwen4-35B-A3B-Strata), Apache 2.0), built with quantization-aware training (QAT) to run Qwen 4 on lower-memory Windows/Linux PCs and Apple Silicon Macs.

### Three QAT Compressed Packs for Consumer Hardware
Instead of quantizing every weight uniformly, Strata preserves higher precision on frequently routed experts and edge layers, pairing each pack with a lightweight `~0.16 GiB` routing guide to prefetch upcoming experts from RAM or SSD:
- **Compact (`11.49 GB` · `12 GB` recommended GPU):** matches the BF16 original's next-token pick `89.3%` of the time with a `3.69%` change rate on high-confidence tokens (`2.13` average bits per expert, with `64.1%` quantized to `1.81` bits).
- **Balanced (`22.64 GB` · `24 GB` recommended GPU):** `96.8%` exact next-token match and just `0.13%` drift on high-confidence words (`4.85` average bits).
- **Ultra (`28.08 GB` · `32 GB` recommended GPU):** `97.6%` exact next-token match and `0.04%` drift on high-confidence words (`6.21` average bits).
- **Minimum floor:** every pack boots from a **`6 GB` VRAM GPU** or a **`16 GB` Apple Silicon Mac**, with modest KV cache overhead (`~0.32 GiB` at `32K` context).

### The Fine Print on Real Disk Footprint & Quality
- **Mandatory PLE lookup table (`+11.52 GB` extra):** every pack also requires **`Qwen4-35B-A3B-PLE-Q4.gguf` (`11.52 GB`)**—or **`PLE-Q8_0.gguf` (`21.76 GB`)** on high-RAM machines. It uses **zero GPU VRAM** (streaming row-by-row from RAM or SSD), but real disk space starts around **`~23 GB`** for `Compact` plus `PLE-Q4` (excluding optional `MTP.strata` `0.38 GB` and `Vision.strata` `0.89 GB`).
- **Quality tradeoff on `Compact`:** while `Balanced` and `Ultra` track the full-precision model closely across the 36-prompt evaluation (`5,760` tokens), `Compact` drops to `75.62%` on its hardest prompt. For tool-calling coding agents like **GraviQwen 4** that rely on strict JSON and exact code patches, `Compact` trades precision to fit tight memory, whereas `Balanced` remains the sweet spot when memory allows.

### Real Requirements on Mac (`Apple Silicon` + `Metal`)
- **Apple Silicon only (`M1` or newer):** Strata ships a native `.dmg` installer backed by its custom **Metal** engine (`docs/MAC.md`); **Intel Macs are unsupported**. Requires **macOS 15 or newer** and model files placed on the **internal SSD**.
- **macOS 15 vs. macOS 26 prefill gap:** on macOS 15, prompt processing runs **~10× slower** (`~60` vs. `635 tok/s`) because fast Metal prompt primitives require macOS 26, though token generation throughput stays comparable.
- **SSD streaming on `16–64 GB` Macs:** when weights exceed unified memory capacity, Strata streams experts directly from SSD and disables the MTP drafter below `96 GB`, preserving answer quality at lower speeds.

### How It Connects with GraviQwen 4
Because **Strata** exposes **OpenAI- and Anthropic-compatible local APIs** (`strata launch` or desktop app), it can serve directly as a local inference backend for **[GraviQwen 4](https://videotutoriales.com/posts/graviqwen4-agente-local.html)**. This opens a clean, practical route to bring GraviQwen 4 to **Apple Silicon Macs (`16 GB+`)** and **`6–12 GB` VRAM PCs** by adapting only the app's OS launcher and system utilities rather than rebuilding an inference engine from scratch.
