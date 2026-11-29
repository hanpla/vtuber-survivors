# Coding Conventions

Code style, naming, and TypeScript conventions for React (Vite) projects. Directory layout and architecture boundaries are defined separately in `docs/architecture.md`.

> **Scope:** Apply these conventions to new code. When making targeted edits to existing files or CLI/auto-generated code (e.g., `components/ui/*`, generated DB types), match the local style per `ai-directives.md` unless refactoring is requested.

---

## 1. File & Directory Naming

- Use `kebab-case` for directories and files (e.g., `user-profile/user-card.tsx`, `use-auth.ts`, `format-date.ts`). Dot-suffix qualifiers are allowed where conventional (e.g., `order.columns.tsx`).
- Keep framework- or tooling-mandated filenames intact where required (e.g., `main.tsx`, `vite.config.ts`).

---

## 2. Symbol Naming

- **Components & Types:** Use `PascalCase`. Do **not** use `I` or `T` prefixes (use `User`, not `IUser` or `TUser`).
- **Component Props:** Name props types as `<ComponentName>Props` (e.g., `UserCardProps`).
- **Variables, Functions & Hooks:** Use `camelCase` (`useAuth`, `formatDate`, `selectedId`).
- **Module-Level Constants:** Use `UPPER_SNAKE_CASE` for static constants (e.g., `MAX_RETRY_COUNT`).
- **Booleans:** Prefix boolean variables, fields, and props with `is`, `has`, `can`, or `should` (e.g., `isLoading`, `hasAccess`, `canSubmit`, `shouldRefetch`), except for standard HTML/ARIA or third-party UI props (e.g., `disabled`, `open`, `checked`, `required`).
- **Event Handlers:** Prefix callback props with `on*` (e.g., `onSubmit`) and internal handler functions with `handle*` (e.g., `handleSubmit`).

---

## 3. Type Definitions

- Default to `type` for objects, component props, unions, and utility types.
- Reserve `interface` for cases that genuinely need declaration merging or explicit extension (e.g., augmenting third-party module types).
- Do not use TypeScript `enum`. When a runtime lookup object is needed, use an `as const` object with a derived union type instead:

```ts
export const USER_ROLE = {
  ADMIN: "admin",
  MEMBER: "member",
} as const;

export type UserRole = (typeof USER_ROLE)[keyof typeof USER_ROLE];
```

- For simple component props or local variants that do not need a runtime object, use a string literal union `type` directly (e.g., `type ButtonVariant = "primary" | "secondary"`).
- Avoid exporting `as const` objects from `.tsx` component files to preserve React Fast Refresh (`react-refresh/only-export-components`): keep file-local constants unexported, or move shared constants to `constants.ts`.

---

## 4. Type Safety & Inference

- **No `any` or `!`:** Never use `any` or non-null assertions (`!`). Represent unknown data as `unknown` and narrow it before use.
- **Minimize `as` assertions:** Avoid casting with `as`; prefer type guards, discriminated unions, or schema parsing.
- **Schema-first external boundaries:** When a schema library (e.g., Zod) is installed (or approved), validate untrusted external data (API responses, form inputs, env/search params) with schemas and infer types from them rather than duplicating manual type definitions.
- **Return type inference:** Rely on TypeScript inference for components and internal functions. Add explicit return types only for complex logic or shared/public APIs where explicit contracts improve clarity.

---

## 5. Exports & Component Style

- **Named exports by default:** Export components, hooks, utilities, and types as named exports.
- **Tooling-only default exports:** Use `default export` only when required by tooling or React APIs (e.g., `vite.config.ts` or `React.lazy` targets).
- **Function declarations vs. arrow functions:** Use `function` declarations for React components. Prefer `const` arrow functions for hooks, utilities, and internal handlers:

```tsx
type UserCardProps = {
  name: string;
  onSelect: (name: string) => void;
};

export function UserCard({ name, onSelect }: UserCardProps) {
  const handleClick = () => {
    onSelect(name);
  };

  return <button onClick={handleClick}>{name}</button>;
}
```

- **Props destructuring:** Destructure props directly in the component parameter list (or at the top of the component if forwarding rest props).

---

## 6. Imports

- **Separate type imports:** Always use `import type` for type-only imports:

```ts
import type { UserCardProps } from "./user-card";
```

- **No barrel files:** Do not create or import from `index.ts` / `index.tsx` barrel files; import directly from the source module.
- **Path aliases vs. relative paths:** Always use `@/` path aliases when importing across different top-level directories or feature folders. Always use relative imports (`./`, `../`) when importing files within the same feature or module folder.
- **Import order:** Defer to the project's configured formatter/linter import sorting if present. Otherwise, group imports in the following order (keeping `import type` statements within their matching path group):
  1. External packages
  2. Internal `@/` alias imports
  3. Relative imports (`./`, `../`)
  4. Style and asset imports

---

## 7. Comments & Error Handling

- **Explain why, not what:** Write concise comments only when clarifying non-obvious intent, tradeoffs, or constraints—do not restate what the code already expresses.
- **No empty `catch` blocks:** Always handle, log, or rethrow caught errors explicitly with context; never swallow errors silently.
