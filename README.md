# BGI Studio

A browser-based Turbo C++ `graphics.h` IDE, deterministic BGI rendering engine, and interactive Computer Graphics Algorithm Lab.

## Architecture

BGI Studio separates responsibilities into cleanly decoupled TypeScript modules:

- **`src/bgi/`**: Deterministic pixel-buffer BGI rendering engine (`BGIEngine`), 16-color EGA/VGA palette table, 8x8 fill pattern bitmaps, 5x7 pixel bitmap font, double-buffered pages (`setactivepage`/`setvisualpage`), viewport clipping, and PNG export.
- **`src/cpp/`**: Real C++ preprocessor (`#include`, `#define`, `#ifdef`/`#ifndef`), tokenizer, recursive-descent AST parser with line/column diagnostics, and step-bounded async AST interpreter wired directly to `BGIEngine`.
- **`src/algorithms/`**: Pure TypeScript implementations of 17 computer graphics algorithms (Line Drawing, Circle Drawing, Ellipse Drawing, Polygon Filling, Clipping, 2D Homogeneous Transformations, and 3D Wireframe Projections) that emit live step-by-step `AlgorithmTrace` objects and CSV exports.
- **`src/storage/`**: Local-first IndexedDB persistence (`projectDb.ts`) with automatic fallback for saving, duplicating, importing, and exporting `.cpp` projects without requiring an account.
- **`src/data/`**: Runnable C++ example library, searchable `graphics.h` API reference & compatibility matrix, and 12 structured Computer Graphics lessons with Beginner and Advanced views.
- **`src/components/`**: Modular React UI components (`GraphicsCanvas`, `CodeEditor` powered by Monaco, `AlgorithmLab`, `ExamplesView`, `LearnView`, `DocsView`, `SettingsView`, `CommandPalette`).
- **`wasm/graphics.h`**: Emscripten-ready C++ header declaring the BGI JS-bridge surface for optional Clang/LLVM WebAssembly compilation of arbitrary C++17 STL programs.

## Execution Model

Programs run 100% locally inside the browser with zero server-side code execution. The built-in C++ engine parses and interprets the Turbo C++ graphics subset (functions, recursion, structs, pointers/references like `&gd`/`&gm`, 1D/2D arrays, loops, `switch`, `cout`/`cin`, `printf`/`scanf`, `math.h`, `delay`, `getch`, `kbhit`, and all implemented `graphics.h` APIs) with configurable step and wall-clock time limits to stop infinite loops safely.

## Quick Start

```bash
npm install
npm run dev
```

## Testing & Production Build

```bash
npm test
npm run build
```
