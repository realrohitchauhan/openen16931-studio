# BOARD — OpenEN16931 Studio

Zero-backend, browser-local EN 16931 e-invoice validator, viewer, and builder/exporter (UBL 2.1 / CII XML & PDF/human-readable preview).

## Status Legend

- `DONE` — Complete, verified via `npm run verify`, and delivered in PR / `main`.
- `IN_PROGRESS` — Currently active on a feature branch.
- `PENDING` — Queued and not yet started.

## Phased Ticket Queue

### Phase 0 — Bootstrap

| Ticket | Scope | Owner | Status |
| :--- | :--- | :--- | :--- |
| `T0` | Bootstrap, CI, UI tokens, zero-backend guard | Acc 1 (Rohit) | `DONE` (`rohit/t0-bootstrap`) |

### Phase 1 — Core Engine (`src/core/`)

| Ticket | Scope | Owner | Status |
| :--- | :--- | :--- | :--- |
| `C1` | Core XML parser + EN 16931 schema/syntax detection for UBL 2.1 / CII | Acc 1 (Rohit) | `DONE` (`rohit/c1-xml-parser`) |
| `C2` | Core EN 16931 business rules & arithmetic/VAT validation engine with clear `[RuleID] — What failed. Expected: X. Fix: Y.` diagnostics | Acc 1 (Rohit) | `PENDING` |
| `C3` | Export engine: clean human-readable HTML/PDF invoice view, normalized JSON summary, and XML download | Acc 1 (Rohit) | `PENDING` |
| `C4` | Sample datasets + large-file RAM guard + Web Worker offloading | Acc 1 (Rohit) | `PENDING` |

### Phase 2 — UI Workbench (`src/ui/`)

| Ticket | Scope | Owner | Status |
| :--- | :--- | :--- | :--- |
| `U1` | App shell, `#0F766E` accent, flat UI tokens, mobile 375px layout, keyboard shortcuts `Esc`/`Ctrl+K`, accessible roles | Acc 2 | `PENDING` |
| `U2` | Dropzone + live validation workbench + filterable diagnostics list | Acc 2 | `PENDING` |
| `U3` | Structured invoice preview / field inspector + side-by-side XML source highlight | Acc 2 | `PENDING` |
| `U4` | Empty/error states, privacy badge, export panel, and subtle beta/pre-check disclaimer | Acc 2 | `PENDING` |

### Phase 3 — QA & Release

| Ticket | Scope | Owner | Status |
| :--- | :--- | :--- | :--- |
| `Q1` | QA sweep, edge-case XML tests, XSS/XXE safety checks, mobile/a11y checks | Shared | `PENDING` |
| `Q2` | Production `README.md`, static Cloudflare Pages config, final release check | Shared | `PENDING` |
