---
{
  "slug": "curso-rust-ep052-rustgrep-tdd-entorno",
  "date": "2026-12-23",
  "published_at": "2026-12-23T08:01:00Z",
  "category": "ia-cursos",
  "featured": true,
  "image": "assets/img/curso-rust-ep052-rustgrep-tdd-entorno.webp",
  "youtube_es": "MpfRY1cSOew",
  "youtube_en": null,
  "youtube_trailer": null,
  "es": {
    "title": "Curso de Rust (Ep. 52): Proyecto CLI rustgrep (Parte 2) — TDD, Variables de Entorno y stderr frente a C++",
    "summary": "Ya publicado en YouTube en 4K a 60 fps (31:50, narración en español) el Episodio 52 del Curso de Rust: llevamos nuestra CLI real rustgrep a estándares de producción aplicando TDD (Rojo → Verde → Refactor), variables de entorno seguras en Rust 2024 (error E0133 con env::set_var unsafe), validación booleana sin la trampa de .is_ok(), precedencia CLI sobre entorno, separación estricta entre stdout y stderr (-m/--summary) e inyección con std::io::Write (run_with_writers) para probar ambos flujos en memoria con Vec de u8 (10/10 tests en verde, 0 avisos en cargo clippy y 0 bloques unsafe).",
    "tags": ["Rust", "Rust 2024", "Curso de Rust", "TDD", "CLI", "rustgrep", "C++", "stdout", "stderr", "Videotutorial 4K60"]
  },
  "en": {
    "title": "Rust Course (Ep. 52): CLI Tool rustgrep (Part 2) — TDD, Environment Variables & stderr vs. C++",
    "summary": "Now live on YouTube in 4K at 60 fps (31:50, Spanish narration with verified Rust 2024 source code on GitHub): Episode 52 upgrades our real CLI tool rustgrep to production engineering practices with native TDD (Red → Green → Refactor), thread-safe environment variables in Rust 2024 (error E0133 on unsafe env::set_var), strict boolean parsing avoiding the .is_ok() trap, CLI over env precedence, clean stdout vs. stderr separation (-m/--summary), and std::io::Write dependency injection (run_with_writers) to test both streams in memory with Vec<u8> (10/10 passing tests, 0 clippy warnings, 0 unsafe blocks).",
    "tags": ["Rust", "Rust 2024", "Rust Course", "TDD", "CLI", "rustgrep", "C++", "stdout", "stderr", "4K60 Video Tutorial"]
  },
  "links": [
    { "label_es": "Ver Episodio 52 en YouTube (4K60 ES)", "label_en": "Watch Episode 52 on YouTube (4K60 ES)", "url": "https://youtu.be/MpfRY1cSOew", "primary": true },
    { "label_es": "Lista completa del Curso de Rust (Ep. 001–052)", "label_en": "Full Rust Course Playlist (Ep. 001–052)", "url": "https://www.youtube.com/playlist?list=PLEtcGQaT56cjyWtocSmiJk81Fibbsj1Do" },
    { "label_es": "Código fuente y Desafío 052 en GitHub", "label_en": "Episode 52 Source & Challenge on GitHub", "url": "https://github.com/0utKast/curso-rust/tree/main/proyectos/ep052_rustgrep_tdd_y_entorno" },
    { "label_es": "Repositorio Oficial en GitHub (0utKast/curso-rust)", "label_en": "Official GitHub Repository (0utKast/curso-rust)", "url": "https://github.com/0utKast/curso-rust" },
    { "label_es": "NotebookLM del Curso de Rust", "label_en": "Rust Course NotebookLM Companion", "url": "https://tinyurl.com/enlacerust" },
    { "label_es": "Documentación oficial std::env::var (Rust)", "label_en": "Official std::env::var Documentation (Rust)", "url": "https://doc.rust-lang.org/std/env/fn.var.html" }
  ]
}
---
<!-- ES -->
Ya está publicado en abierto en **[YouTube en 4K a 60 fps (`31:50`)](https://youtu.be/MpfRY1cSOew)** el **Episodio 52** del **Curso de Rust orientado a programadores de C y C++**, dando un salto decisivo de calidad en nuestra herramienta CLI real **`rustgrep`** bajo **Rust 2024 Edition**, con el proyecto completo verificado en GitHub y un formato visual renovado de 40 golpes visuales (escenas 3D estilo Pixar, viñetas de cómic, diagramas y código determinista).

### TDD, entorno seguro en Rust 2024, `stderr` y Desafío Práctico 052
- **Ciclo TDD nativo en Cargo (Rojo → Verde → Refactor) frente a C++:** por qué `cargo test` elimina la fricción inicial de configurar CMake, GoogleTest/Catch2 y binarios de prueba separados. Demostración real en compilación de la fase roja (`rustc --edition 2024 --test`, `exit code: 101`), fase verde con `buscar<'a>` *zero-copy* y refactorización con pruebas de integración.
- **Variables de entorno y seguridad multihilo en Rust 2024 (`error[E0133]`):** contraste entre `std::getenv`/`setenv` (punteros nulos y carreras de datos POSIX) frente a `std::env::var` (`Result<String, VarError>`). Diagnóstico real del compilador mostrando por qué `env::set_var` exige un bloque `unsafe` en Rust 2024 y cómo evitar todo bloque `unsafe` inyectando el entorno en `Config::build_with_env(args, Option<&str>)`.
- **Validación booleana estricta y fin de la trampa `.is_ok()`:** `interpretar_booleano_entorno` evita que `RUSTGREP_IGNORE_CASE=0` o `false` se evalúen como `true`, normalizando espacios/mayúsculas y devolviendo `ErrorCli::VariableEntornoInvalida` ante valores no válidos.
- **Precedencia profesional `CLI > entorno > false`:** soporte del flag `-s`/`--case-sensitive` junto a `-i`/`--ignore-case` usando `Option<bool>` interno para que la línea de comandos mande siempre sobre la variable de entorno.
- **Separación estricta `stdout` vs. `stderr` y flag `-m`/`--summary`:** las coincidencias salen limpias por `stdout` para no romper tuberías ni redirecciones, mientras que el resumen estructurado `[rustgrep] archivo=... patron='...' modo=... lineas=... coincidencias=...` viaja exclusivamente por `stderr`.
- **Inyección de dependencias con `std::io::Write` (`run_with_writers`):** polimorfismo estático de coste cero que permite delegar en `io::stdout().lock()`/`io::stderr().lock()` en producción y pasar dos `Vec<u8>` en los tests para comprobar ambos canales en memoria sin lanzar subprocesos.
- **Batería verificada y Desafío 052:** **10/10 pruebas de integración en verde**, **0 avisos** en `cargo clippy --all-targets -- -D warnings` y **0 bloques `unsafe`**, disponible en [`proyectos/ep052_rustgrep_tdd_y_entorno/`](https://github.com/0utKast/curso-rust/tree/main/proyectos/ep052_rustgrep_tdd_y_entorno).

<!-- EN -->
Now live in open access on **[YouTube in 4K at 60 fps (`31:50`)](https://youtu.be/MpfRY1cSOew)** *(narrated in **Spanish**, with verified Rust 2024 source code and docs on GitHub)* is **Episode 52** of the **Rust Course for C and C++ developers**, upgrading our real CLI tool **`rustgrep`** to production-grade engineering under **Rust 2024 Edition**, featuring a refreshed 40-beat visual presentation combining Pixar-style 3D scenes, comic strips, clean diagrams, and deterministic code slides.

### Native TDD, Rust 2024 Env Safety, `stderr` & Challenge 052
- **Native TDD Cycle (Red → Green → Refactor) vs. C++:** how Cargo's built-in test runner removes the setup friction of CMake, GoogleTest/Catch2, and separate test binaries. Real compiler captures walk through the red step (`rustc --edition 2024 --test`, `exit code: 101`), green zero-copy `buscar<'a>`, and integration-test refactoring.
- **Thread-Safe Environment Variables in Rust 2024 (`error[E0133]`):** contrasting C/C++ `std::getenv`/`setenv` (nullable pointers and POSIX data races) against `std::env::var` (`Result<String, VarError>`), showing real `rustc` output for why `env::set_var` is now `unsafe` in Rust 2024, and avoiding `unsafe` entirely via `Config::build_with_env(args, Option<&str>)`.
- **Strict Boolean Parsing Without the `.is_ok()` Trap:** `interpretar_booleano_entorno` prevents `RUSTGREP_IGNORE_CASE=0` or `false` from silently evaluating as `true`, trimming/lowercasing input and returning `ErrorCli::VariableEntornoInvalida` on invalid values.
- **Explicit `CLI > env > false` Precedence:** adding `-s`/`--case-sensitive` alongside `-i`/`--ignore-case` backed by an internal `Option<bool>` so explicit CLI flags always override the environment variable.
- **Strict `stdout` vs. `stderr` Separation (`-m`/`--summary`):** keeping `stdout` strictly pure for pipes and redirections while routing the structured summary `[rustgrep] archivo=... patron='...' modo=... lineas=... coincidencias=...` exclusively to `stderr`.
- **Zero-Cost Dependency Injection with `std::io::Write` (`run_with_writers`):** delegating to `io::stdout().lock()`/`io::stderr().lock()` in production and injecting two `Vec<u8>` buffers in tests to verify both streams deterministically in memory with no subprocesses.
- **Verified Suite & Challenge 052:** **10/10 passing integration tests**, **0 warnings** under `cargo clippy --all-targets -- -D warnings`, and **0 `unsafe` blocks**, available in [`proyectos/ep052_rustgrep_tdd_y_entorno/`](https://github.com/0utKast/curso-rust/tree/main/proyectos/ep052_rustgrep_tdd_y_entorno).
