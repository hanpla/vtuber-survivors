# Project Guidelines

## Tech Stack & Styling

- **Stack:** Vite + React 19 + TypeScript + HTML5 Canvas 2D
- **Styling:**
  - Keep global design tokens (`:root`), base reset, app shell, and shared `.pixel-*` primitives in `src/app/index.css`.
  - Use co-located **CSS Modules (`*.module.css`)** for all feature- and component-specific styles (do not append feature styles to `src/app/index.css`).

## Always-On Directives (Read Before Any Task)

Always read and follow these guidelines before starting any work:

@[ai-directives](docs/ai-directives.md)
@[architecture](docs/architecture.md)
@[coding-conventions](docs/coding-conventions.md)
