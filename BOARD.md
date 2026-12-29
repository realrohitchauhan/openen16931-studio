# OpenEN16931 Studio — Execution Board

| Ticket | Scope | Branch | PR | Status |
| :--- | :--- | :--- | :--- | :--- |
| `T0` | Scaffold Vite + React + TS, ESLint, Vitest, CI, zero-backend guard, baseline UI | `feat/T0` | #3 | Done |
| `C1` | Safe browser-local XML parser & format detector (UBL 2.1 / CII, XXE/DOCTYPE reject) | `feat/C1` | #4 | Done |
| `C2` | Core EN 16931 business rules, mandatory fields, arithmetic & VAT rounding validation | `feat/C2` | #5 | Done |
| `C3` | Client-side export engine (escaped HTML/PDF view, normalized JSON summary, XML download) | `feat/C3` | #6 | Done |
| `C4` | Fictional DEMO samples, large-file RAM guard, locally bundled Vite Web Worker + fallback | `feat/C4` | #7 | Done |
| `U1` | Flat UI app shell (`#0F766E`, `#E2E8F0`, `tabular-nums`, `375px` mobile, `Esc`/`Ctrl+K`, ARIA) | `feat/U1` | #8 | Done |
| `U2` | Dropzone, sample selector, live worker workbench, RAM guard modal, filterable diagnostics | `feat/U2` | #9 | Done |
| `U3` | Structured invoice preview + side-by-side/stacked XML viewer with diagnostic jump/highlight | `feat/U3` | #10 | Done |
| `U4` | Export panel wired to C3, empty/error states, privacy badge, beta pre-check disclaimer | `feat/U4` | #11 | Done |
| `Q1` | QA sweep: edge-case XML, XSS/XXE payloads, mobile `375px` & accessibility verification | `feat/Q1` | Opening | In Review |
| `Q2` | Production `README.md`, zero dead links/placeholders, mark all tickets Done | `feat/Q2` | - | Todo |
