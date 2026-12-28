# HANDOFF — OpenEN16931 Studio

Cross-account engineering handoff for `realrohitchauhan/openen16931-studio` (Project 3 of the zero-backend compliance pipeline).

## Non-Negotiable Invariants

1. **Zero-Backend:** 100% browser-local processing. No `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, external APIs, CDN fetches, or telemetry in `src/`.
   - Enforced statically by ESLint (`eslint.config.js`) and Vitest (`tests/zero-backend.test.ts`).
   - Fonts (`IBM Plex Sans`, `IBM Plex Mono`) are self-hosted via `@fontsource` and bundled into `dist/`.
2. **UI Craft Rules:** Flat design only — no gradients, no glassmorphism (`backdrop-filter`), no emojis.
   - Primary accent: `#0F766E` (`--color-accent`), hover `#115E59`.
   - Surfaces: `#FFFFFF` / `#F8FAFC` with `1px solid #E2E8F0` borders.
   - Typography: `tabular-nums` for amounts, tax rates, dates, and rule/ticket IDs.
   - Responsive down to `375px` mobile viewport width.
3. **Safety (XML / XSS / XXE):**
   - Use safe XML parsing without `innerHTML` injection.
   - Reject or neutralize `DOCTYPE`, external entities, and entity expansion payloads (no XXE).
   - Escape all untrusted invoice text when rendering previews or generating HTML/PDF exports.
4. **Honest Framing:**
   - Clearly label the app as a client-side beta / pre-check utility, not formal tax, accounting, or legal certification.

## Folder Structure

```text
openen16931-studio/
├── .github/workflows/
│   └── verify.yml          # CI: npm ci && npm run verify on PRs & pushes to main
├── public/
│   └── favicon.svg         # Flat #0F766E geometric icon
├── src/
│   ├── App.tsx             # T0 minimal flat landing shell (replaced/expanded in U1-U4)
│   ├── index.css           # Tailwind v4 + flat CSS custom properties + self-hosted fonts
│   └── main.tsx            # React 19 entry point
│   # Planned:
│   # ├── core/             # C1 parser, C2 rule engine, C3 exporters, C4 samples/worker
│   # └── ui/               # U1-U4 shell, dropzone, diagnostics, inspector, export panel
├── tests/
│   ├── setup.ts            # @testing-library/jest-dom matchers
│   ├── app.test.tsx        # Baseline shell smoke tests
│   └── zero-backend.test.ts # Static guard: no network APIs, no CDN URLs, no gradients
├── BOARD.md                # Phased ticket queue (T0..Q2)
├── HANDOFF.md              # Invariants, layout, and session handoff log
├── eslint.config.js        # Strict TS/React lint + zero-backend rule
├── index.html              # Static SPA host document (zero external URLs)
├── package.json            # Scripts: dev, typecheck, lint, test, build, verify
├── tsconfig.json           # Strict TypeScript config (src, tests, vite.config.ts)
└── vite.config.ts          # Vite + Tailwind v4 + Vitest (jsdom)
```

## Verification Command

```bash
npm run verify
```

Runs sequentially:
1. `npm run typecheck` (`tsc --noEmit`)
2. `npm run lint` (`eslint .`)
3. `npm test` (`vitest run`)
4. `npm run build` (`tsc --noEmit && vite build`)

## Current Ticket Status

- **Done:** `T0` (branch `rohit/t0-bootstrap`, PR open to `main`)
- **Next:** `C1` (Core XML parser + EN 16931 schema/syntax detection for UBL 2.1 / CII)

## Session Log

- **Date | Account | Ticket:** 2026-12-28 | Acc 1 (Rohit) | `T0` (`rohit/t0-bootstrap`)
- **Completed:** Scaffolded Vite + React + TypeScript (strict + `noUncheckedIndexedAccess`), Tailwind CSS v4 with flat `#0F766E` / `#E2E8F0` UI tokens and self-hosted IBM Plex fonts, ESLint zero-backend rules, Vitest + Testing Library smoke and invariant tests, minimal flat landing shell with beta/pre-check disclaimer, `BOARD.md`, `HANDOFF.md`, and `.github/workflows/verify.yml`.
- **Files Touched:** `.gitignore`, `.github/workflows/verify.yml`, `BOARD.md`, `HANDOFF.md`, `eslint.config.js`, `index.html`, `package.json`, `package-lock.json`, `public/favicon.svg`, `src/App.tsx`, `src/index.css`, `src/main.tsx`, `tests/app.test.tsx`, `tests/setup.ts`, `tests/zero-backend.test.ts`, `tsconfig.json`, `vite.config.ts`.
- **Edge Cases / Next Agent Note:** `C1` should implement safe DOM/text XML parsing with explicit rejection of `<!DOCTYPE` / `<!ENTITY` declarations (XXE defense) and normalize both UBL 2.1 (`Invoice` / `CreditNote`) and UN/CEFACT CII (`CrossIndustryInvoice`) namespaces into a typed intermediate representation. Keep all processing inside `src/core/` with zero DOM rendering side effects so `C4` can run it inside a Web Worker.
