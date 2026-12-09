---
{
  "slug": "microsoft-freehand-agent-harness",
  "date": "2026-12-07",
  "published_at": "2026-12-07T22:05:00Z",
  "source": "Kingy AI / Microsoft Research",
  "source_url": "https://kingy.ai/blog/microsoft-freehand-agent-harness/",
  "topic": "ia",
  "image": "assets/img/highlights/microsoft-freehand.webp",
  "es": {
    "title": "Microsoft Freehand: el harness minimalista que mejora a los agentes frontera a mitad de coste (y por qué en local el efecto se invierte)",
    "summary": "Microsoft Research libera bajo licencia MIT un harness con ~200 palabras de prompt, un único bash y memoria editable (transcript.json): sube +5,1 puntos y recorta un 49 % el gasto de API en modelos frontera, pero pierde en modelos pequeños y carece de sandbox.",
    "note": "Estamos estudiando la posibilidad de probar Freehand en modo experimental (en entorno aislado) para ver qué ideas concretas podemos trasladar a GraviQwen 4 —como darle al modelo un medidor de contexto en cada turno o poda controlada del historial— sin renunciar a la estructura ni a las medidas de seguridad que necesitan los modelos locales.",
    "tags": ["Microsoft Freehand", "Agent Harness", "IA Local", "GraviQwen 4", "Open Source"]
  },
  "en": {
    "title": "Microsoft Freehand: The Minimalist Harness That Outperforms Frontier Agents at Half the Cost (and Why Local Models Reverse the Result)",
    "summary": "Microsoft Research open-sources (MIT) a minimalist harness with a ~200-word prompt, a single bash shell, and self-editable transcript.json: +5.1 pts higher and 49% lower API cost on frontier models, yet worse on smaller models and shipped with zero sandboxing.",
    "note": "We are exploring testing Freehand in an experimental isolated setup to see which concrete patterns we can bring back to GraviQwen 4—such as exposing a live per-turn context meter and selective history pruning—while keeping the structured workflows and safety guardrails that local models rely on.",
    "tags": ["Microsoft Freehand", "Agent Harness", "Local AI", "GraviQwen 4", "Open Source"]
  },
  "links": [
    {
      "label_es": "Paper oficial en arXiv (2612.02442)",
      "label_en": "Official Paper on arXiv (2612.02442)",
      "url": "https://arxiv.org/abs/2612.02442"
    },
    {
      "label_es": "Repositorio microsoft/FreeHand (GitHub)",
      "label_en": "microsoft/FreeHand Repo (GitHub)",
      "url": "https://github.com/microsoft/FreeHand"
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
Microsoft Research ha publicado **Freehand** ([`arXiv:2612.02442`](https://arxiv.org/abs/2612.02442) y repositorio MIT [`microsoft/FreeHand`](https://github.com/microsoft/FreeHand)), un *agent harness* minimalista que traslada *The Bitter Lesson* al diseño de agentes de programación: cuando los modelos base alcanzan nivel frontera, los envoltorios cargados de reglas rígidas, decenas de herramientas predeclaradas y compactaciones automáticas terminan estorbando y encareciendo cada tarea.

### Qué propone Freehand
En el núcleo evaluado del paper, el *harness* reduce la orquestación a cuatro piezas esenciales:
- **Prompt de entorno mínimo (~200 palabras):** describe el sistema de ejecución sin imponer flujos paso a paso ni largas listas de instrucciones prescriptivas.
- **Una sola herramienta (`bash`):** el modelo escribe sus propios scripts, fija sus propios *timeouts* y accede a herramientas o servidores MCP bajo demanda desde consola, sin inflar el arranque cargando todos los esquemas de herramientas.
- **Memoria autogestionada (`transcript.json`):** el propio agente puede inspeccionar, recortar o editar su historial de trabajo; la compactación automática existe pero viene desactivada por defecto.
- **Medidor por turno y visión nativa:** informa en cada paso del tamaño de contexto usado, tokens, coste estimado y tiempo transcurrido, además de admitir capturas de pantalla como bloques de imagen nativos.

### Impacto real medido en modelos frontera
Frente a los *harnesses* oficiales (**Codex**, **Claude Code** y **Gemini CLI**) usando **GPT-6 Astra**, **Claude Opus 5.5** y **Gemini 4 Carbon** en cinco baterías de pruebas (*Terminal-Bench 4*, *Terminal-Bench Science*, *Agents' Last Exam*, *OSWorld 2.1* y *AutomationBench*):
- **+5,1 puntos porcentuales de media** en las 11 comparativas con modelos frontera evaluadas por los autores (destacando *OSWorld 2.1* con GPT-6 Astra: `+7,9` puntos, bajando de `US$14,94` a `US$3,96` por intento).
- **49 % menos de coste estimado de API:** cayó de una media de **US$7,34** a **US$3,73** por intento (y en el promedio de 10 escenarios Astra/Opus logró `63,2 %` a `US$3,23` en `31,7` min netos frente a `58,4 %` a `US$6,70` de Codex/Claude Code).
- **Más allá de "tener una sola herramienta":** en *Terminal-Bench 4* con Astra también superó a `mini-swe-agent` —que igualmente expone solo una shell— (`57,1 %` a `US$3,12` frente a `53,7 %` a `US$4,21`), demostrando que el ahorro proviene de eliminar políticas fijas de flujo e historial.

### Los 3 límites críticos: modelos pequeños, seguridad y Windows
- **El resultado se invierte en modelos pequeños o de menor escala:** al probar tres modelos inferiores en *Terminal-Bench 4*, **Freehand perdió en los tres** frente a los *harnesses* estructurados (`GPT-6 Sol`: `29,2 %` vs. `34,9 %` en Codex; `Claude Sonnet 5.5`: `34,9 %` vs. `41,6 %` en Claude Code; `DeepSeek V4.1 Flash`: `23,8 %` vs. `28,9 %` en DeepSeek Harness). El andamiaje explícito sigue siendo clave cuando no se usa un modelo frontera.
- **Cero sandbox y cero confirmación de comandos:** `freehand-ai` (`v0.1.3`) ejecuta comandos directamente con los permisos de archivos, red y variables de entorno de tu usuario (y los logs de sesión pueden registrar secretos). Sus propios autores advierten que solo debe probarse en **entornos aislados y desechables** (contenedores o máquinas virtuales, recordando además que un contenedor con red abierta no impide exfiltración si montas ficheros sensibles).
- **Vista previa temprana y sin soporte nativo en Windows:** requiere Python `>= 3.10` y soporta macOS, Linux y uso vía **WSL2**; el soporte nativo en Windows sigue pendiente. Además, la build `v0.1.3` activa recordatorios de progreso por defecto que ya se apartan ligeramente del núcleo de ~200 palabras del estudio, y los tiempos por suite varían (en *Terminal-Bench Science* con Astra tardó `58,9` min frente a `35,3` min de Codex).

### Utilidad práctica y pruebas previstas para GraviQwen 4
Aunque Freehand no reemplaza hoy a un agente local seguro en Windows, sí funciona como una cantera muy valiosa de patrones de diseño. En nuestras próximas pruebas experimentales con **[GraviQwen 4](https://videotutoriales.com/posts/graviqwen4-agente-local.html)** estudiaremos en entorno aislado cómo incorporar un **medidor de presupuesto/contexto visible para el modelo**, **poda selectiva de salidas largas de terminal** y **carga diferida de herramientas** —manteniendo intactas las guardas (`Plan`/`Ejecutar`, `Revisar`/`Auto`, `Revertir`) que los modelos locales como **Qwen 4 MoE** siguen necesitando para rendir al máximo.

<!-- EN -->
Microsoft Research has released **Freehand** ([`arXiv:2612.02442`](https://arxiv.org/abs/2612.02442) and MIT-licensed repo [`microsoft/FreeHand`](https://github.com/microsoft/FreeHand)), a minimalist agent harness applying *The Bitter Lesson* to coding agents: as base models reach frontier capability, heavy wrappers packed with rigid workflows, dozens of preloaded tool schemas, and forced compaction get in the way and inflate API bills.

### What Freehand Does
In the paper's evaluated core, the harness strips orchestration down to four components:
- **Minimal runtime prompt (~200 words):** describes the execution environment with almost no prescriptive step-by-step rules.
- **A single tool (`bash`):** the model writes its own scripts, sets custom timeouts, and reaches MCP servers or CLI utilities on demand via shell without loading every tool schema at startup.
- **Self-managed working memory (`transcript.json`):** the model can inspect, trim, and reorganize its own working history; auto-compaction exists but defaults to off.
- **Per-turn resource meter & native vision:** reports context size, token count, estimated cost, and elapsed time on each turn, while attaching screenshots as native image blocks.

### Measured Impact on Frontier Models
Across five benchmark suites (*Terminal-Bench 4*, *Terminal-Bench Science*, *Agents' Last Exam*, *OSWorld 2.1*, and *AutomationBench*) with **GPT-6 Astra**, **Claude Opus 5.5**, and **Gemini 4 Carbon**, Freehand outperformed first-party harnesses (**Codex**, **Claude Code**, and **Gemini CLI**):
- **+5.1 percentage points higher on average** across all 11 frontier comparisons run by the authors (peaking on *OSWorld 2.1* with Astra at `+7.9` pts while cutting cost from `US$14.94` to `US$3.96` per attempt).
- **49% lower mean modeled API cost:** dropped from **US$7.34** to **US$3.73** per attempted task (across 10 Astra/Opus settings, Freehand averaged `63.2%` at `US$3.23` and `31.7` net minutes versus `58.4%` at `US$6.70` for Codex/Claude Code).
- **More than just "one shell tool":** on *Terminal-Bench 4* with Astra it also beat `mini-swe-agent`—which likewise exposes a single shell tool—(`57.1%` at `US$3.12` vs. `53.7%` at `US$4.21`), showing that removing rigid workflow and history policies drives the difference.

### Three Critical Limits: Smaller Models, Security & Windows
- **The result reverses on smaller/lower-tier models:** across all three smaller models tested on *Terminal-Bench 4*, **Freehand scored lower** than structured first-party harnesses (`GPT-6 Sol`: `29.2%` vs. `34.9%` in Codex; `Claude Sonnet 5.5`: `34.9%` vs. `41.6%` in Claude Code; `DeepSeek V4.1 Flash`: `23.8%` vs. `28.9%` in DeepSeek Harness). Explicit scaffolding remains essential below frontier tier.
- **No built-in sandbox or command approval:** `freehand-ai` (`v0.1.3`) runs commands directly under your user account's file, network, and environment permissions (and logs can capture printed secrets). The authors explicitly recommend testing only in **isolated, disposable containers or VMs** (noting that containers with open network access still cannot stop outbound data leaks if sensitive files are mounted).
- **Early preview & no native Windows support yet:** MIT-licensed (`Python >= 3.10`), supporting macOS, Linux, and CLI/browser execution under **WSL2** while native Windows support remains pending. The `v0.1.3` release also enables interactive progress reminders by default—diverging slightly from the paper's ~200-word core—and per-suite runtimes still vary (`58.9` min vs. `35.3` min for Codex on Astra *Terminal-Bench Science*).

### Practical Takeaways & Experimental Plans for GraviQwen 4
While Freehand is not a drop-in replacement for a safe local Windows coding agent, its architecture is a rich source of concrete ideas. In upcoming isolated experiments with **[GraviQwen 4](https://videotutoriales.com/posts/graviqwen4-agente-local.html)** we plan to evaluate how to bring over a **model-visible per-turn context/budget meter**, **selective terminal-output pruning**, and **deferred tool loading**—without sacrificing the structured workflows (`Plan`/`Execute`, `Review`/`Auto`, `Revert`) and safety guardrails that local models like **Qwen 4 MoE** rely on.
