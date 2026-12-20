---
{
  "slug": "curso-rust-ep051-rustgrep-cli-arquitectura",
  "date": "2026-12-20",
  "published_at": "2026-12-20T10:37:00Z",
  "category": "ia-cursos",
  "featured": true,
  "image": "assets/img/curso-rust-ep051-rustgrep-cli-arquitectura.webp",
  "youtube_es": "uDYXHERn10c",
  "youtube_en": null,
  "youtube_trailer": null,
  "es": {
    "title": "Curso de Rust (Ep. 51): Proyecto CLI Real rustgrep (Parte 1) — main.rs, lib.rs, I/O y Errores frente a C++",
    "summary": "Ya publicado en YouTube en 4K a 60 fps (29:34, narración en español) el Episodio 51 del Curso de Rust: construimos desde cero nuestra herramienta CLI real rustgrep analizando std::env::args, lectura segura con std::fs::read_to_string, arquitectura main.rs delgado frente a lib.rs comprobable, Config::build con ErrorCli, Box dyn Error, stderr frente a stdout y #[must_use], cerrando con el Desafío 051 (flags -i, -n, -c, separador --, búsqueda zero-copy, 8/8 tests en verde y 0 avisos en cargo clippy).",
    "tags": ["Rust", "Rust 2024", "Curso de Rust", "CLI", "rustgrep", "C++", "Zero-Copy", "Programación de Sistemas", "O'Reilly Learning", "Videotutorial 4K60"]
  },
  "en": {
    "title": "Rust Course (Ep. 51): Building Real CLI Tool rustgrep (Part 1) — main.rs, lib.rs, I/O & Errors vs. C++",
    "summary": "Now live on YouTube in 4K at 60 fps (29:34, Spanish narration with verified Rust 2024 source code on GitHub): Episode 51 builds our real CLI tool rustgrep from scratch, covering std::env::args, RAII file reads with std::fs::read_to_string, thin main.rs vs. testable lib.rs, Config::build with typed ErrorCli, Box dyn Error, stderr vs. stdout, #[must_use], and Challenge 051 (-i, -n, -c flags, -- separator, zero-copy search, 8/8 passing tests and 0 clippy warnings).",
    "tags": ["Rust", "Rust 2024", "Rust Course", "CLI", "rustgrep", "C++", "Zero-Copy", "Systems Programming", "O'Reilly Learning", "4K60 Video Tutorial"]
  },
  "links": [
    { "label_es": "Ver Episodio 51 en YouTube (4K60 ES)", "label_en": "Watch Episode 51 on YouTube (4K60 ES)", "url": "https://youtu.be/uDYXHERn10c", "primary": true },
    { "label_es": "Lista completa del Curso de Rust (Ep. 001–051)", "label_en": "Full Rust Course Playlist (Ep. 001–051)", "url": "https://www.youtube.com/playlist?list=PLEtcGQaT56cjyWtocSmiJk81Fibbsj1Do" },
    { "label_es": "Código fuente y Desafío 051 en GitHub", "label_en": "Episode 51 Source & Challenge on GitHub", "url": "https://github.com/0utKast/curso-rust/tree/main/proyectos/ep051_rustgrep_cli_arquitectura" },
    { "label_es": "Repositorio Oficial en GitHub (0utKast/curso-rust)", "label_en": "Official GitHub Repository (0utKast/curso-rust)", "url": "https://github.com/0utKast/curso-rust" },
    { "label_es": "NotebookLM del Curso de Rust", "label_en": "Rust Course NotebookLM Companion", "url": "https://tinyurl.com/enlacerust" },
    { "label_es": "Documentación oficial std::env::args (Rust)", "label_en": "Official std::env::args Documentation (Rust)", "url": "https://doc.rust-lang.org/std/env/fn.args.html" }
  ]
}
---
<!-- ES -->
Ya está publicado en abierto en **[YouTube en 4K a 60 fps (`29:34`)](https://youtu.be/uDYXHERn10c)** el **Episodio 51** del **Curso de Rust orientado a programadores de C y C++**, con el que arrancamos la construcción real de **`rustgrep`**, una herramienta de consola minimalista y verificada bajo **Rust 2024 Edition**, apoyada en *The Rust Programming Language (3.ª Edición)*, *Command-Line Rust*, *Programming Rust (3.ª Edición)*, *Effective Rust* y *Rust for C++ Developers*.

### Arquitectura, diagnósticos reales y Desafío Práctico 051
- **Argumentos CLI seguros frente a `argc`/`argv` de C y C++:** captura con `std::env::args()` garantizando UTF-8, alternativa `args_os()` para rutas arbitrarias, papel de `args[0]` y uso del separador `--` en `cargo run --`.
- **Lectura de archivos con RAII determinista e I/O explícito:** `std::fs::read_to_string()` frente a `FILE*`/`fopen` y `std::ifstream`, cierre automático mediante `Drop`, propagación con `?` y contraste directo contra el anti-patrón `.expect()` (mostrando el *panic* real con `exit code: 101`).
- **Separación profesional `main.rs` vs. `lib.rs`:** mantener `src/main.rs` reducido a apenas 19 líneas como adaptador CLI delgado y aislar la lógica pura y comprobable en `src/lib.rs`, permitiendo pruebas de integración reales sin acoplarse a `process::exit(1)`.
- **`Config::build`, `ErrorCli` y canales `stdout` / `stderr`:** por qué renunciar a `Config::new` con pánico en favor de `Config::build(&args)` devolviendo `Result<Self, ErrorCli>` (`FaltanArgumentos`, `FlagDesconocido`, `ArgumentosSobrantes`, `PatronVacio` con `Display` y `std::error::Error`), enviando datos a `stdout` y errores a `stderr` mediante `eprintln!`.
- **`Box<dyn Error>` y protección `#[must_use]` frente a C:** coordinación de errores heterogéneos con `?` en `run()`, y diagnóstico real de `rustc` (`warning: unused Result that must be used`) que impide ignorar silenciosamente fallos de disco como ocurre con `fclose` o `write` en C.
- **Desafío Práctico 051 resuelto y verificado:** endurecimiento de `rustgrep` con flags cortos y largos (`-i`/`--ignore-case`, `-n`/`--line-number`, `-c`/`--count`), separador explícito `--` para patrones que empiezan por guion (como `-WARN`), búsqueda *zero-copy* (`Coincidencia<'a>`), **8/8 tests de integración en verde** y **0 avisos en `cargo clippy --all-targets -- -D warnings`**, disponible en [`proyectos/ep051_rustgrep_cli_arquitectura/`](https://github.com/0utKast/curso-rust/tree/main/proyectos/ep051_rustgrep_cli_arquitectura).

<!-- EN -->
Now live in open access on **[YouTube in 4K at 60 fps (`29:34`)](https://youtu.be/uDYXHERn10c)** *(narrated in **Spanish**, with verified Rust 2024 source code and English/Spanish docs on GitHub)* is **Episode 51** of the **Rust Course for C and C++ developers**, kicking off our real command-line search tool **`rustgrep`** under **Rust 2024 Edition**, grounded in *The Rust Programming Language (3rd Edition)*, *Command-Line Rust*, *Programming Rust (3rd Edition)*, *Effective Rust*, and *Rust for C++ Developers*.

### Architecture, Compiler Diagnostics & Challenge 051
- **Safe CLI Arguments vs. C/C++ `argc`/`argv`:** iterating `std::env::args()` with strict UTF-8 validation, `args_os()` for arbitrary OS paths, understanding `args[0]`, and separating Cargo options via `cargo run --`.
- **Deterministic RAII File I/O & Avoiding `.expect()` Panics:** `std::fs::read_to_string()` vs. `FILE*`/`fopen` and `std::ifstream`, guaranteed `Drop` cleanup, `?` error propagation, and contrasting clean `exit code: 1` messages against raw `.expect()` panics (`exit code: 101`).
- **Thin `main.rs` vs. Testable `lib.rs` Architecture:** keeping `src/main.rs` at just 19 lines as a thin CLI adapter while isolating all reusable, testable domain logic inside `src/lib.rs` free from `process::exit(1)`.
- **`Config::build`, Typed `ErrorCli` & `stdout` vs. `stderr`:** choosing fallible `Config::build(&args)` returning `Result<Self, ErrorCli>` (`FaltanArgumentos`, `FlagDesconocido`, `ArgumentosSobrantes`, `PatronVacio` implementing `Display` and `std::error::Error`) instead of panicking `new`, routing search data to `stdout` and errors to `stderr` via `eprintln!`.
- **`Box<dyn Error>` & `#[must_use]` vs. Ignored C Return Codes:** propagating heterogeneous errors cleanly through `?` in `run()`, plus real `rustc` warning output (`warning: unused Result that must be used`) preventing silent I/O failures.
- **Verified Challenge 051 Solution:** extending `rustgrep` with short/long flags (`-i`/`--ignore-case`, `-n`/`--line-number`, `-c`/`--count`), explicit `--` separator for dash-prefixed patterns (`-WARN`), zero-copy borrowed matches (`Coincidencia<'a>`), **8/8 passing integration tests**, and **0 warnings** under `cargo clippy --all-targets -- -D warnings` in [`proyectos/ep051_rustgrep_cli_arquitectura/`](https://github.com/0utKast/curso-rust/tree/main/proyectos/ep051_rustgrep_cli_arquitectura).
