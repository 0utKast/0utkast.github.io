---
{
  "slug": "qwen-4-hugging-face",
  "date": "2026-12-04",
  "source": "Hugging Face",
  "source_url": "https://huggingface.co/blog/qwen4",
  "topic": "ia",
  "image": "assets/img/highlights/qwen4-hf.webp",
  "es": {
    "title": "Lanzamiento de Qwen 4 (Qwen4-35B-A3B): Inteligencia multimodal nativa con 1M de contexto en local",
    "summary": "Alibaba Qwen Team publica en Hugging Face el primer modelo de la generación Qwen 4 bajo licencia Apache 2.0: MoE híbrido con ~3.8B de parámetros activos por token, entrada de texto/imagen/vídeo y soporte desde el día 0 para ejecución local.",
    "note": "Ya tenemos preparada una aplicación funcionando con Qwen 4 y esperamos publicar un vídeo pronto mostrándola en acción. De momento dejamos aquí destacada la noticia oficial de su lanzamiento.",
    "tags": ["Qwen 4", "Hugging Face", "MoE", "Apache 2.0", "IA Local"]
  },
  "en": {
    "title": "Qwen 4 Release (Qwen4-35B-A3B): Natively Multimodal On-Device Intelligence with 1M Context",
    "summary": "Alibaba Qwen Team releases the first Qwen 4 generation model on Hugging Face under Apache 2.0: a hybrid MoE with ~3.8B active parameters per token, native text/image/video input, and day-0 local inference support.",
    "note": "We already have an application ready built around Qwen 4 and expect to publish a video showcasing it soon. For now, we are highlighting the official launch post here.",
    "tags": ["Qwen 4", "Hugging Face", "MoE", "Apache 2.0", "Local AI"]
  },
  "links": [
    {
      "label_es": "Modelo en Hugging Face",
      "label_en": "Model on Hugging Face",
      "url": "https://huggingface.co/Qwen/Qwen4-35B-A3B"
    }
  ]
}
---
<!-- ES -->
El equipo de Qwen en Alibaba y Hugging Face han presentado oficialmente **Qwen4-35B-A3B**, el primer lanzamiento de la familia **Qwen 4** bajo licencia abierta **Apache 2.0**, diseñado para llevar capacidades multimodales avanzadas y contexto largo directamente a entornos locales y en dispositivo.

### Puntos clave
- **Arquitectura MoE eficiente:** Combina ~35B de parámetros principales con ~3.8B de parámetros activos por token (256 expertos enrutados + experto compartido), junto a una tabla de ~20.5B de *Per-Layer N-gram Embeddings* (PLE, ~56B parámetros totales).
- **Diseño híbrido de atención y flujos residuales:** Alterna bloques de 4 capas con 3 capas de memoria lineal (**Gated DeltaNet**) y 1 capa de **Qwen Sparse Attention (QSA)** capaz de atender hasta 2.048 tokens seleccionados en ventanas nativas de **1 millón de tokens**, además de 4 flujos residuales paralelos mezclados por compuertas aprendidas.
- **Multimodalidad nativa (texto, imagen y vídeo):** Incorpora un *Vision Transformer* (parches 16×16 fusionados en grupos 2×2) que procesa imágenes y vídeo nativo (muestreo a 2 fps agrupado por pares de fotogramas).
- **Control de razonamiento y velocidad:** Permite ajustar el esfuerzo de razonamiento (`reasoning_effort`: `"xhigh"`, `"high"`, `"low"`, `"off"`) e incluye soporte para *Multi-Token Prediction (MTP)* en `GGUF` y `OMLX`.
- **Ecosistema listo desde el día 0:** Disponible en `BF16`, `FP8`, `OMLX` y cuantizaciones `GGUF` (`Q4_K_M`, `Q6_K`, `Q8_0`) para `transformers`, `llama.cpp` / Llama App, `vLLM`, `SGLang`, `MLX` y `TRL` (incluyendo un flujo de *Reinforcement Learning* aplicado a ciberdefensa).

### Por qué lo destacamos
La combinación de licencia Apache 2.0, solo ~3.8B parámetros activos y ventana nativa de 1M de tokens convierte a Qwen 4 en una base especialmente sólida para aplicaciones locales de análisis, código y automatización sin depender de APIs externas.

<!-- EN -->
Alibaba's Qwen Team and Hugging Face have officially introduced **Qwen4-35B-A3B**, kicking off the **Qwen 4** generation under the **Apache 2.0** license to bring frontier-class multimodal intelligence and long-context reasoning to local and on-device hardware.

### Key Takeaways
- **Efficient Hybrid MoE:** Pairs ~35B main parameters with only ~3.8B active parameters per token (256 routed experts plus a shared expert), alongside ~20.5B *Per-Layer N-gram Embedding* (PLE) parameters (~56B total).
- **Hybrid Attention & Multi-Stream Residuals:** Repeats a 4-layer block with 3 linear-memory **Gated DeltaNet** layers and 1 **Qwen Sparse Attention (QSA)** layer selecting up to 2,048 tokens across a native **1M-token context window**, plus 4 learned-gated residual streams.
- **Native Multimodal Input (Text, Image & Video):** Features a Vision Transformer (16×16 patches merged 2×2) supporting native image and video inputs (2 fps sampling paired across consecutive frames).
- **Controllable Reasoning & MTP:** Exposes direct `reasoning_effort` levels (`"xhigh"`, `"high"`, `"low"`, `"off"`) and ships a Multi-Token Prediction (MTP) drafter for `GGUF` and `OMLX`.
- **Day-0 Ecosystem Support:** Ships with `BF16`, `FP8`, `OMLX`, and `GGUF` (`Q4_K_M`, `Q6_K`, `Q8_0`) checkpoints ready for `transformers`, `llama.cpp` / Llama App, `vLLM`, `SGLang`, `MLX`, and `TRL` (including a cyber-defense RL fine-tuning pipeline).

### Why It Matters
With an Apache 2.0 license, ~3.8B active parameters per token, and native 1M context, Qwen 4 is a strong foundation for local AI applications, coding assistants, and multimodal workflows without external API lock-in.
