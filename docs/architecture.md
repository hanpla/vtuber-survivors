# Project Architecture & Folder Structure Rules

Rules governing directory layout, layer responsibilities, component decomposition, custom hook extraction, and module boundaries for standalone React (Vite) feature-sliced development. Aligned with the `react-project-structure` skill.

---

## 1. Directory Layout Template

All application source code lives under `src/` (mapped to `@/*` in `tsconfig.json`):

```text
src/
├── main.tsx                     # Vite entry point (mounts root app into DOM)
├── app/                         # App shell, global providers, and state-based screen switching only
│   ├── app.tsx                  # Root application shell (composes layout shell & active screen)
│   ├── providers.tsx            # Optional: root providers (ThemeProvider, ErrorBoundary, etc.)
│   └── index.css                # Design tokens and global base styles
│
├── pages/                       # Thin top-level screens composing features (switched by app state)
│   └── <screen>/                # 1 screen = 1 folder
│       ├── <screen>-page.tsx    # Composes feature components and wires screen transition callbacks
│       └── <screen>-page.module.css # Optional: co-located screen layout styles
│
├── features/                    # Domain/business logic grouped by feature (1 slice = 1 folder)
│   └── <feature>/
│       ├── components/          # Thin composition view + focused sub-components (sections, dialogs, items)
│       ├── hooks/               # Feature-specific custom hooks (use-*.ts) for state & side effects
│       ├── store.ts             # Optional: feature-scoped client state store
│       ├── api.ts               # Optional: external API or persistence client functions (split into api/*.ts when large)
│       ├── lib/                 # Optional: feature-scoped pure domain engines/parsers
│       ├── schema.ts            # Validation schemas (e.g., Zod) and inferred types
│       ├── types.ts             # Optional: pure TypeScript types (no Zod/runtime)
│       ├── utils.ts             # Optional: feature-scoped pure domain helpers
│       ├── defaults.ts          # Optional: form default values and initial state
│       ├── constants.ts         # Optional: feature-scoped constants, labels, and select options
│       └── <name>.test.ts(x)    # Co-located unit and integration tests
│
├── components/
│   ├── layout/                  # Shared domain-agnostic application shell and navigation components
│   ├── common/                  # Domain-agnostic composite components (ProgressGauge, EmptyState, ConfirmDialog, etc.)
│   └── ui/                      # Domain-agnostic UI primitives (e.g., shadcn/ui CLI-managed primitives only)
│
├── hooks/                       # Domain-agnostic custom hooks shared across multiple features (use-*.ts)
└── lib/                         # Domain-agnostic infrastructure, storage/SDK clients, env, and pure utilities
```

---

## 2. Layer Responsibilities & Placement Rules

When creating a new file, determine its location using these rules:

### 2.1 `src/app/` & `src/pages/` — Thin App Shell & Screen Composition Layer

- **`src/app/`:** Handles global providers (`providers.tsx`), root error boundary, global styles (`index.css`), and top-level state-based screen switching (`app.tsx`) only.
- **`src/pages/`:** Thin top-level screens (`<screen>/<screen>-page.tsx`) that compose one or more feature views and wire screen-level transition callbacks or shared context.
- **Prohibited:** Domain business logic, complex state machines, validation schemas, or large stateful components.

### 2.2 `src/features/<feature>/` — Domain Feature Layer

Every domain concept or user-facing capability owns a dedicated folder under `src/features/<feature>/`. Create only the files a feature actually needs:

- **`components/`:** Keep the top-level feature view as a thin composition container and split distinct UI sections, modals/forms, and list/row items into focused sibling components.
- **`hooks/`:** Custom hooks (`use-*.ts`) encapsulating coordinated client state, validation, async pipelines, or browser side effects.
- **`store.ts`:** Optional feature-scoped client state store (e.g., Zustand, React context store) when state is shared across multiple components inside the feature.
- **`api.ts` / `api/<verb>-<name>.ts`:** Optional data access or persistence adapter functions. Split by operation (`get-*`, `create-*`, `update-*`, `delete-*`) when a feature has multiple operations.
- **`lib/` / `utils.ts`:** Feature-scoped pure domain logic, parsers, engines, and helpers decoupled from React.
- **`schema.ts`, `types.ts`, `constants.ts`, `defaults.ts`:** Validation schemas, pure TypeScript types, static labels/options, and initial defaults.
- **`<name>.test.ts(x)`:** Tests co-located directly inside the feature folder.

### 2.3 `src/components/` — Shared Domain-Agnostic UI Layer

- **`src/components/ui/`:** Reserved strictly for low-level UI primitives (e.g., shadcn/ui CLI-managed primitives).
- **`src/components/common/`:** Reusable domain-agnostic composite components (e.g., `ProgressGauge`, `EmptyState`, `ConfirmDialog`).
- **`src/components/layout/`:** Domain-agnostic application shell and navigation components (e.g., `AppHeader`, `AppShell`). Inject feature UI via `ReactNode` slots from `src/app/` or `src/pages/`.
- **Strict Isolation:** Nothing under `src/components/` may import from `src/features/*`, `src/pages/*`, or `src/app/*`.

### 2.4 `src/hooks/` — Shared Custom Hooks Layer

- Domain-agnostic React hooks (`use-*.ts`) reused across features or decoupled from domain rules (e.g., viewport, debounce, keyboard shortcuts, `localStorage`).
- If a hook contains domain rules for a single feature, keep it in `src/features/<feature>/hooks/` instead.

### 2.5 `src/lib/` — Shared Infrastructure & Utilities Layer

- Domain-agnostic infrastructure such as storage helpers (`src/lib/storage.ts`), environment variable validation (`src/lib/env.ts`), third-party SDK initialization, and pure utilities (`src/lib/utils.ts`).
- Must remain free of feature-specific UI or business workflows.

---

## 3. Component Decomposition & Custom Hook Extraction Rules

### 3.1 File Role Slots & Responsibility-Based Splitting

Prevent monolithic components by assigning each concern to its own file slot rather than relying on arbitrary line limits:

| File Pattern | Responsibility |
| :--- | :--- |
| `<feature>-view.tsx` / `<feature>-panel.tsx` | Thin composition container wiring hooks/data to child sections |
| `<part>.tsx` (e.g., `item-filter-bar.tsx`, `item-card.tsx`) | Focused UI section or list/row item |
| `<verb>-<target>-dialog.tsx` / `-form.tsx` | Dedicated modal, drawer, sheet, or form split by verb |
| `*.columns.tsx` | Table column definitions |
| `hooks/use-*.ts` | Coordinated client state, async pipelines, browser effects |
| `store.ts` / `api.ts` | Feature-scoped client store and optional data/persistence adapters |
| `utils.ts` / `defaults.ts` / `constants.ts` | Feature-scoped pure helpers, initial defaults, static labels/options |
| `schema.ts` / `types.ts` | Validation schemas (`schema.ts`) vs pure TypeScript types (`types.ts`) |

Split proactively along natural responsibility and state boundaries whenever a component gains:

1. **Mixed orchestration and detail:** The component both coordinates feature state/hooks and renders detailed markup for multiple child sections.
2. **Independent state or lifecycle:** A UI block owns its own local state, effects, timers, focus/overlay lifecycle, or benefits from an isolated re-render boundary.
3. **Distinct UI regions or workflows:** Separate regions (toolbar/header, filter bar, sidebar, list item, detail panel), overlays/forms (modal, drawer, sheet), tabs, view modes (`list` / `create` / `edit`), or wizard steps.
4. **Repeated structure or embedded helpers:** Repeated structural JSX patterns, large static option/label tables (`constants.ts`, `defaults.ts`), or multiple local helper components accumulating in one file.

**Cohesion guardrail:** Do not split single-use markup that lacks an independent state, lifecycle, or clear responsibility boundary. If extracting a component only adds pass-through props and indirection, keep it together.

### 3.2 When to Extract a Custom Hook (`hooks/use-*.ts`)

Extract stateful logic into `src/features/<feature>/hooks/use-<name>.ts` (or `src/hooks/use-<name>.ts` when domain-agnostic) when **any** of the following apply:

1. **Coordinated State & Validation:** A component manages coupled state variables (`useState`, `useReducer`, `useTransition`), derived prop-sync logic, multi-step form state, or schema validation with field-level errors.
2. **Async Pipelines & Browser Side Effects:** A component manages async data flows, timers/animation frames, event listeners, focus/scroll lifecycle (`useEffect`), media queries, or browser storage.
3. **Shared Stateful Behavior:** Two or more components reuse the same state transition or interaction flow.

Keep hooks focused on React state and side effects — move pure, React-independent logic (validation helpers, data mappers, parsers, calculations) into a co-located pure module (`utils.ts`, `lib/`) whenever it can be tested or reused without React.

### 3.3 When to Prefer a Component or Inline State

- When state and JSX markup are coupled 1:1 (e.g., an image component managing its own `onError` fallback state), extract a presentation component in `components/` rather than a hook.
- Keep a single, self-contained local UI toggle (such as one `isOpen` boolean or a trivial controlled input) inline inside the component.

---

## 4. Dependency & Boundary Rules

1. **Unidirectional Dependency Flow**
   - Allowed import direction:
     `src/main.tsx` → `src/app/` → `src/pages/` → `src/features/*` → `src/components/{layout,common,ui}` / `src/hooks` / `src/lib`
   - Lower layers (`components/*`, `hooks/*`, `lib/*`) must **never** import from `features/*`, `pages/*`, or `app/*`.
   - `features/*` must **never** import from `pages/*` or `app/*`.
2. **Cross-Feature Isolation (Acyclic DAG)**
   - Compose multiple features at the `src/pages/` (or `src/app/`) layer whenever possible.
   - When one feature must reference another feature's components, stores, hooks, or types, import directly from the owning feature's module in **one direction only** — never create circular dependencies between features.
3. **No Barrel Files (`index.ts` / `index.tsx`)**
   - Never create `index.ts` / `index.tsx` re-export files in any directory. Import directly from the specific source file (e.g., `@/features/settings/store`, `@/components/layout/app-header`). Direct imports prevent circular dependencies, preserve tree-shaking, and keep Vite dev cold starts fast.
4. **Import Path Conventions**
   - Use `@/` path aliases across different top-level directories or across different feature folders.
   - Use relative imports (`./`, `../`) within the same feature or module folder.

---

## 5. Standard Workflow for Adding a New Feature

When adding a new feature or ticket:

1. **Identify layer boundaries:** Locate or create `src/features/<feature>/` for domain logic and UI, keeping domain-agnostic primitives/composites/shells in `src/components/{ui,common,layout}`, `src/hooks/`, and `src/lib/`.
2. **Define domain contracts first:** Add validation schemas (`schema.ts`), pure types (`types.ts`), constants (`constants.ts`), and defaults (`defaults.ts`).
3. **Implement state & pure domain logic:** Place pure logic in `utils.ts` or `lib/`, feature-level state in `store.ts`, and any persistence/API adapters in `api.ts` (or `api/*.ts`).
4. **Decompose UI before coding:** Plan the thin top-level container, focused section/dialog subcomponents, and custom hooks (`hooks/use-*.ts`) before writing JSX.
5. **Wire the screen:** Compose feature components inside a thin `src/pages/<screen>/<screen>-page.tsx` and connect it to state-based screen switching in `src/app/`.
6. **Co-locate tests:** Add unit/integration tests directly under `src/features/<feature>/` (or alongside the target module).
