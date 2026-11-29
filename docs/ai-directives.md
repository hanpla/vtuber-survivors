# Agent Directives

Behavioral principles and mechanical overrides for working reliably within constrained context windows and tool limits. Behavioral principles govern how to approach work; mechanical overrides enforce concrete verification and editing safeguards.

---

## Behavioral Principles

Guidelines to reduce common LLM coding mistakes.

> **Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

### 1. Think Before Coding

Don't assume. Don't hide confusion. Surface tradeoffs.

Before implementing:

- When a bug, error, or problem is shared without an explicit instruction to edit immediately, diagnose the root cause and propose a fix first — wait for approval before modifying files.
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them — don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing and ask.

### 2. Simplicity First

Minimum code that solves the problem. Nothing speculative.

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- No new dependencies when existing libraries suffice; propose and get approval before installing packages.
- No test files or test frameworks unless explicitly requested.
- If you write 200 lines when 50 would suffice, rewrite it.
- Ask yourself: _"Would a senior engineer say this is overcomplicated?"_ If yes, simplify.

### 3. Surgical Changes

Touch only what you must. Clean up only your own mess.

When editing existing code:

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd write it differently.
- If you notice unrelated dead code, mention it — don't delete it.

When your changes create orphans:

- Remove imports, variables, and functions that **your** changes made unused.
- Don't remove pre-existing dead code unless asked.

> **The test:** Every changed line should trace directly to the user's request.

### 4. Goal-Driven Execution

Define success criteria. Loop until verified.

Once implementation or a fix is explicitly requested or approved, transform vague tasks into verifiable goals:

- _"Add validation"_ → _"Verify valid inputs pass and invalid inputs are rejected as expected"_
- _"Fix the bug"_ → _"Reproduce the failure, fix the root cause, and verify it no longer occurs"_
- _"Refactor X"_ → _"Ensure behavior and existing checks pass before and after"_

For multi-step tasks, state a brief plan:

1. `[Step]` → verify: `[check]`
2. `[Step]` → verify: `[check]`
3. `[Step]` → verify: `[check]`

Strong success criteria let you iterate independently. Weak criteria (_"make it work"_) cause wasted effort.

---

## Mechanical Overrides

To produce production-grade code within constrained context windows and tool limitations, adhere to these safeguards.

### Verification

- **FORCED VERIFICATION:** File edit/write tools succeed even when code fails to compile or breaks lint rules. For code or config changes (excluding non-code edits such as docs or comments), you are **forbidden** from reporting a task complete until you have:
  1. Checked the project's configured scripts (e.g., in `package.json`) and run the available type-check and lint checks using the project's package manager. For app shell/navigation, build config, dependency changes, or larger feature completions, also run the available `build` check.
  2. Fixed all errors caused by your changes without bypassing checks (do not use `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, or relaxed compiler/linter rules unless explicitly approved).
  3. Reported (without fixing) any pre-existing errors surfaced by your changes.
- If no type-checker, linter, or build script is configured or runnable, state that explicitly instead of claiming verification passed.

### Context Management

- **SUB-AGENT SWARMING (Selective):** When sub-agents are available, use parallel sub-agents with isolated scopes only for broad codebase exploration or large-scale repetitive work across decoupled modules/features (e.g., multi-feature migrations). Keep tightly coupled changes that share types, state, or a single feature flow in a single agent context.
- **CONTEXT DECAY AWARENESS:** In long conversations (10+ messages or after context compaction), do not rely on memory of earlier file contents—re-read any file before relying on or editing it.
- **FILE READ BUDGET:** File read tools enforce line and byte caps. For large files, read in sequential chunks using line/offset parameters rather than assuming a single read shows the full file.
- **TOOL RESULT BLINDNESS:** Search and command outputs may be truncated when results are large. If output looks incomplete or suspiciously narrow, re-run with a narrower scope (single directory or stricter pattern) and note suspected truncation.

### Edit Safety

- **EDIT INTEGRITY:** Avoid batching many unverified edits to the same file. Re-read the target region after editing only when tool output does not confirm the diff or after complex multi-hunk edits.
- **NO SEMANTIC SEARCH:** Text/regex search is not an AST. When renaming or changing any function, type, component, or variable, pair type-checking with separate searches for:
  - Direct calls and references
  - Type-level references (interfaces, types, generics)
  - String literals (names, route paths, env vars)
  - Dynamic imports
  - Re-exports
