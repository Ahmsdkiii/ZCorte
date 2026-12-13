---
name: code-review-clean-code
description: Clean code principles, TypeScript strictness, MVVM modularity, layer boundaries, maintainability rules, and INFORMIND FEST Vol. II Clean Code auto-grader rubric compliance.
---

# Clean Code & Code Review Standards

## INFORMIND FEST Vol. II Clean Code Rubric (100 pts Auto-Grader)

Every file created or modified MUST optimize for all 8 official auto-grader criteria:

1. **Code Duplication / DRY (20 pts — Highest Weight):**
   - Extract shared domain rules, formatters, validators, and UI sub-components whenever logic or markup repeats across 2+ places. Never copy-paste large blocks.
2. **Cyclomatic Complexity (15 pts):**
   - Keep decision paths simple per function. Prefer lookup tables/maps, discriminated unions, and focused helper functions over long `if/else if` or `switch` chains.
3. **Architecture & Coupling (15 pts):**
   - Enforce strict unidirectional MVVM + Service-Repository boundaries:
     - **Model** (`src/models/`): pure domain types, rules, and mappers (no React, Next.js, Prisma, or HTTP).
     - **ViewModel** (`src/hooks/use<Feature>ViewModel.ts`): client interaction state, derived UI state, and semantic actions (no JSX or authoritative business rules).
     - **View** (`src/components/`): presentational and layout composition (no DB queries or pricing/stock rules).
     - **Server** (`src/actions/` -> `src/validators/` + `src/server/services/` -> `src/server/repositories/` + `src/server/integrations/`).
   - Avoid circular dependencies and wide barrel `index.ts` re-exports that hurt tree-shaking.
4. **Function Size (10 pts):**
   - Keep individual functions proportional and focused (practical target **<= 40–50 lines** per function; extract helpers when a function handles multiple steps).
5. **Nesting Depth (10 pts):**
   - Keep control-flow nesting shallow (**<= 3 levels**). Always use early returns and guard clauses instead of deep `if/else` pyramids.
6. **Web Quality — HTML & CSS (10 pts):**
   - Use semantic HTML5 landmarks (`main`, `header`, `nav`, `section`, `article`, `footer`), accessible labels, `alt` text, WCAG 2.2 AA contrast, and merge conditional Tailwind classes via `cn(...)`.
7. **Dead / Unused Code (5 pts):**
   - Zero unused imports, unused variables, unreachable branches, debug `console.log`, commented-out code, or untracked `TODO`s (required format: `TODO(<owner>): <context> [<FR-ID or issue>]`).
8. **React / Next.js Specific Rules (15 pts):**
   - **No God Components:** Keep files cohesive and readable (**<= 250 lines** per `prd/15-quality-security-testing.md` NFR-06). Break large organisms into focused sub-components by responsibility.
   - **Limit Hook Stacking:** Avoid piling excessive `useState` / `useEffect` calls in a single component or hook (practical target **<= 6–8 hooks** per component; group cohesive state or split by domain use case).

## TypeScript & Integrity Rules (Anti-Disqualification)

- **Zero Linter Manipulation:** NEVER add global or file-level `eslint-disable` comments to bypass checks (explicit disqualification risk under competition rules).
- **Strict TypeScript:** Maintain `strict: true` and `noUncheckedIndexedAccess: true`. Never use `any`; avoid `!` and unsafe `as` casts.
- **Naming Conventions:** `PascalCase.tsx` for React components, `use<Feature>ViewModel.ts` for ViewModel hooks, and role suffixes (`*.service.ts`, `*.repository.ts`, `*.actions.ts`, `*.schema.ts`, `*.mapper.ts`) for server modules.
- **Build & Repo Hygiene:** Keep root `package.json`, `.nvmrc`, `README.md`, and `.gitignore` (`node_modules/`, `vendor/`, `dist/`, `.next/`, `.nuxt/`, `.env`) valid so `npm install && npm run build` and `pnpm check` always pass cleanly.
