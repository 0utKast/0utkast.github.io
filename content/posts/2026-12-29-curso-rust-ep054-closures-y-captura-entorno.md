---
{
  "slug": "curso-rust-ep054-closures-y-captura-entorno",
  "date": "2026-12-29",
  "published_at": "2026-12-29T17:15:00Z",
  "category": "ia-cursos",
  "featured": true,
  "image": "assets/img/curso-rust-ep054-closures-y-captura-entorno.webp",
  "youtube_es": "-ztMko21SDQ",
  "youtube_en": null,
  "youtube_trailer": null,
  "es": {
    "title": "Curso de Rust (Ep. 54): Closures y Captura de Entorno (Fn, FnMut, FnOnce y move frente a C++)",
    "summary": "Ya publicado en YouTube en 4K a 60 fps (22:43, narración en español) el Episodio 54 del Curso de Rust: arrancamos el bloque de programación idiomática en Rust 2024 frente a las lambdas de C++, analizando cómo rustc convierte cada closure en un struct anónimo verificado en compilación, los 3 modos de captura (&T, &mut T con NLL y move hacia hilos), la captura disjunta de campos en Rust 2024 (ConfigNodo), la jerarquía FnOnce → FnMut → Fn con dos errores reales (E0373 y E0507) y sort_by_key (6 evaluaciones en 3 tareas), despacho estático vs. Box<dyn Fn> vs. puntero fn, y el Desafío Práctico 054: un caché genérico Cacher<F, K, V> zero-clone con HashMap::entry. 12/12 tests en verde en 0.00 s, 0 avisos en cargo clippy y 0 bloques unsafe.",
    "tags": ["Rust", "Rust 2024", "Curso de Rust", "Closures", "FnOnce", "FnMut", "Fn", "C++", "Memoización", "Videotutorial 4K60"]
  },
  "en": {
    "title": "Rust Course (Ep. 54): Closures & Environment Capture (Fn, FnMut, FnOnce & move vs. C++)",
    "summary": "Now live on YouTube in 4K at 60 fps (22:43, Spanish narration with verified Rust 2024 source code on GitHub): Episode 54 kicks off the idiomatic Rust 2024 programming block by contrasting Rust closures with C++ [&] lambdas, examining how rustc lowers each closure into a compiler-verified anonymous struct, the 3 capture modes (&T, &mut T with NLL, and move into threads), Rust 2024 disjoint field capture (ConfigNodo), the FnOnce → FnMut → Fn hierarchy with real E0373 and E0507 compiler diagnostics and sort_by_key (6 evaluations across 3 items), static vs. Box<dyn Fn> vs. fn pointer dispatch, and Challenge 054: a generic zero-clone Cacher<F, K, V> built on HashMap::entry. 12/12 passing tests in 0.00 s, 0 clippy warnings, and 0 unsafe blocks.",
    "tags": ["Rust", "Rust 2024", "Rust Course", "Closures", "FnOnce", "FnMut", "Fn", "C++", "Memoization", "4K60 Video Tutorial"]
  },
  "links": [
    { "label_es": "Ver Episodio 54 en YouTube (4K60 ES)", "label_en": "Watch Episode 54 on YouTube (4K60 ES)", "url": "https://youtu.be/-ztMko21SDQ", "primary": true },
    { "label_es": "Lista completa del Curso de Rust (Ep. 001–054)", "label_en": "Full Rust Course Playlist (Ep. 001–054)", "url": "https://www.youtube.com/playlist?list=PLEtcGQaT56cjyWtocSmiJk81Fibbsj1Do" },
    { "label_es": "Código fuente y Desafío 054 en GitHub", "label_en": "Episode 54 Source & Challenge on GitHub", "url": "https://github.com/0utKast/curso-rust/tree/main/proyectos/ep054_closures_y_captura_entorno" },
    { "label_es": "Repositorio Oficial en GitHub (0utKast/curso-rust)", "label_en": "Official GitHub Repository (0utKast/curso-rust)", "url": "https://github.com/0utKast/curso-rust" },
    { "label_es": "NotebookLM del Curso de Rust", "label_en": "Rust Course NotebookLM Companion", "url": "https://tinyurl.com/enlacerust" },
    { "label_es": "Documentación oficial · Closures (TRPL)", "label_en": "Official Rust Book · Closures", "url": "https://doc.rust-lang.org/book/ch13-01-closures.html" }
  ]
}
---
<!-- ES -->
Ya está publicado en abierto en **[YouTube en 4K a 60 fps (`22:43`)](https://youtu.be/-ztMko21SDQ)** el **Episodio 54** del **Curso de Rust orientado a programadores de C y C++**, con el que arrancamos el bloque de programación idiomática bajo **Rust 2024 Edition** entrando a fondo en los **closures y la captura de entorno**, apoyado en un proyecto Cargo verificado en GitHub y un montaje dinámico de 32 planos visuales híbridos (escenas 3D estilo Pixar, viñetas de cómic, *split-screen* editorial, diagramas técnicos y placas deterministas de código).

### `Fn`, `FnMut`, `FnOnce`, `move`, despacho y Desafío Práctico 054
- **Lambdas `[&]` en C++ frente a *structs* anónimos en Rust:** por qué las capturas por referencia en C++ pueden derivar en referencias colgantes en tiempo de ejecución y cómo `rustc` lo impide transformando cada closure en un *struct* anónimo cuyos tiempos de vida se comprueban en compilación, además de la evaluación perezosa con `Option::unwrap_or_else`.
- **Tres modos de captura y captura disjunta de campos:** préstamo inmutable (`&T`), préstamo mutable (`&mut T`) con *Non-Lexical Lifetimes* (NLL) y transferencia de propiedad (`move`) hacia `std::thread::spawn`, junto al diagnóstico real `error[E0373]` cuando una captura sobrevive a su ámbito y la captura precisa de campos disjuntos de `ConfigNodo` en Rust 2024.
- **Jerarquía `FnOnce → FnMut → Fn` y evidencia real de `sort_by_key`:** qué contrato impone cada *trait* según cómo usa las variables capturadas, demostración empírica de por qué `slice::sort_by_key` exige `FnMut` (realiza **`6` evaluaciones** para ordenar 3 tareas) y diagnóstico real `error[E0507]` al intentar mover un `String` desde el entorno dentro de un `FnMut`.
- **Contraste entre tres formas de despacho:** despacho estático de coste cero (`impl Fn` y parámetros genéricos monomorfizados), despacho dinámico mediante `Box<dyn Fn>` con *vtable* en el *heap* y puntero a función plano (`fn`) cuando no existe captura de entorno.
- **Desafío Práctico 054 (`Cacher<F, K, V>` *zero-clone*):** implementación genérica de memoización apoyada en `HashMap::entry`, soporte `FnMut`, lectura sin clonación (`obtener_ref`) verificada con un tipo `SinClone`, métricas e invalidación. **12/12 pruebas de integración en verde en `0.00 s`**, **0 avisos** en `cargo clippy --all-targets -- -D warnings` y **0 bloques `unsafe`**, todo disponible en [`proyectos/ep054_closures_y_captura_entorno/`](https://github.com/0utKast/curso-rust/tree/main/proyectos/ep054_closures_y_captura_entorno).

<!-- EN -->
Now live in open access on **[YouTube in 4K at 60 fps (`22:43`)](https://youtu.be/-ztMko21SDQ)** *(narrated in **Spanish**, with verified Rust 2024 source code and docs on GitHub)* is **Episode 54** of the **Rust Course for C and C++ developers**, launching the idiomatic **Rust 2024 Edition** block with a deep dive into **closures and environment capture**, backed by a verified Cargo project on GitHub and a dynamic 32-beat hybrid visual production (Pixar-style 3D scenes, comic panels, editorial split-screens, architecture diagrams, and deterministic code plates).

### `Fn`, `FnMut`, `FnOnce`, `move`, Dispatch & Challenge 054
- **C++ `[&]` Lambdas vs. Rust Anonymous Structs:** why capturing by reference in C++ can silently leave dangling references at runtime, how `rustc` prevents them by lowering every closure into a compiler-verified anonymous struct, and lazy evaluation via `Option::unwrap_or_else`.
- **Three Capture Modes & Disjoint Field Capture:** immutable borrowing (`&T`), mutable borrowing (`&mut T`) with Non-Lexical Lifetimes (NLL), and ownership transfer (`move`) into `std::thread::spawn`, paired with a real `error[E0373]` diagnostic for a capture outliving its scope and Rust 2024 disjoint field capture on `ConfigNodo`.
- **`FnOnce → FnMut → Fn` Hierarchy & Empirical `sort_by_key` Proof:** the call contract of each closure trait, why `slice::sort_by_key` requires `FnMut` (**`6` evaluations** while sorting 3 items), and a real `error[E0507]` diagnostic when attempting to move a captured `String` out of an `FnMut`.
- **Three Dispatch Strategies Compared:** zero-cost static dispatch (`impl Fn` and monomorphized generics), dynamic dispatch via `Box<dyn Fn>` with a heap-allocated vtable, and plain function pointers (`fn`) when no environment is captured.
- **Challenge 054 (Zero-Clone `Cacher<F, K, V>`):** generic memoization cache built on `HashMap::entry`, `FnMut` support, zero-clone lookups (`obtener_ref`) verified against a `SinClone` type, metrics, and cache invalidation. **12/12 passing integration tests in `0.00 s`**, **0 warnings** under `cargo clippy --all-targets -- -D warnings`, and **0 `unsafe` blocks**, available in [`proyectos/ep054_closures_y_captura_entorno/`](https://github.com/0utKast/curso-rust/tree/main/proyectos/ep054_closures_y_captura_entorno).
