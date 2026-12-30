# OpenEN16931 Studio

**OpenEN16931 Studio** is a zero-backend, browser-local EN 16931 e-invoice validator, structured viewer, and exporter for **UBL 2.1** (`Invoice` / `CreditNote`) and **UN/CEFACT CII** (`CrossIndustryInvoice`) XML documents.

All parsing, rule evaluation, source annotation, and file export run strictly inside your browser using a locally bundled inline Web Worker (with automatic main-thread fallback). No invoice XML or financial metadata ever leaves your device.

---

## Core Guarantees

- **Zero-Backend Architecture:** No `fetch()`, `XMLHttpRequest`, `WebSocket`, `navigator.sendBeacon`, external APIs, analytics, or CDN fonts/scripts. All IBM Plex font assets and worker bundles are served statically from the application bundle.
- **XXE & Memory Safety:** Pure TypeScript, zero-DOM XML parser rejects `<!DOCTYPE>`, `<!ENTITY>`, DTD declarations, custom entity expansion (`XML-003`, `XML-004`), illegal control bytes, and excessive nesting/node counts. A pre-read RAM guard checks `file.size` before decoding buffers (warns at `2.00 MB`, blocks above `15.00 MB`).
- **Zero-XSS Rendering & Exports:** Zero `innerHTML` or `dangerouslySetInnerHTML` in `src/`. Printable HTML/PDF exports strictly escape every field and lock execution with `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline';`.

---

## Supported Formats & EN 16931 Beta Scope

### Supported Syntaxes

| Format | Root Element | Target Namespace |
| :--- | :--- | :--- |
| **UBL 2.1 Invoice** | `Invoice` | `urn:oasis:names:specification:ubl:schema:xsd:Invoice-2` |
| **UBL 2.1 CreditNote** | `CreditNote` | `urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2` |
| **UN/CEFACT CII (D16B)** | `CrossIndustryInvoice` | `urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100` |

### Validated Rule Categories

Diagnostics use a consistent, actionable format (`[RuleID] — What failed. Expected: X. Fix: Y.`) with clickable XML line/column jump targets:

- **XML Syntax & XXE Guards (`XML-001`..`XML-008`):** Well-formedness, namespace prefix binding, control-byte hygiene, DTD/XXE/entity blocking, and depth/node bounds.
- **Format & Profile (`FMT-001`, `FMT-002`, `PROF-001`):** Root syntax/namespace verification and `BT-24` `CustomizationID` check against `urn:cen.eu:en16931:2017`.
- **Mandatory Core Fields (`BR-02`..`BR-09`, `BR-12`..`BR-16`, `BR-21`..`BR-27`):** Document ID, calendar issue date, type code, ISO 4217 currency consistency, Seller/Buyer names and ISO 3166-1 country codes, invoice lines, quantities, unit codes, and non-negative prices.
- **Arithmetic & VAT Rounding (`CALC-LINE`, `BR-CO-10`..`BR-CO-17`, `BR-S-*`, `BR-Z/E/AE/K/G/O-*`):** Line net calculation (`qty * (price / baseQty) - allowances + charges`), line extension totals (`BT-106`), tax-exclusive (`BT-109`), VAT breakdown base/tax calculation within `0.01` rounding tolerance, tax-inclusive (`BT-112`), and payable amount (`BT-115`).

### Beta Pre-Check Disclaimer

> OpenEN16931 Studio is a **client-side beta pre-check utility**. It is designed to catch syntax, structural, mandatory-field, arithmetic, and VAT rounding errors before submission, and does not replace accredited PEPPOL / national e-invoicing Schematron validators or formal tax, legal, and regulatory certification.

---

## Built-In Fictional DEMO Samples

The workbench includes three synthetic fixtures (`DEMO-*` IDs and fictional party data) to test behavior offline without real invoices:

1. **Valid UBL 2.1 Invoice (`demo-ubl-2026-001.xml`)** — Multi-line German-to-Dutch EUR invoice at 19% standard VAT (`18 / 18` checks pass).
2. **Valid UN/CEFACT CII Invoice (`demo-cii-2026-042.xml`)** — French-to-Swiss EUR `CrossIndustryInvoice` with CII `format="102"` dates at 20% VAT (`18 / 18` checks pass).
3. **Broken VAT & Field Sample (`demo-broken-2026-999.xml`)** — Intentionally faulty invoice missing Buyer country (`BR-09`) with line calculation (`CALC-LINE`), VAT (`BR-S-09`), and payable amount (`BR-CO-16`) mismatches.

---

## Exports & Keyboard Shortcuts

- **Print / Save PDF:** Opens browser print dialog on a strictly escaped, CSP-locked HTML sheet (`allow-modals allow-same-origin` iframe without `allow-scripts`).
- **Download Printable HTML:** Single-file escaped HTML report (`openen16931-<id>.html`).
- **Normalized JSON Summary:** Canonical EN 16931 summary + diagnostics (`openen16931-<id>.json`) with inline JSON inspector and copy button.
- **Download Source XML:** Saves the active XML buffer locally (`openen16931-<id>.xml`).
- **Shortcuts:** `Ctrl+K` / `Cmd+K` opens the Quick Command Palette, `Esc` closes modals or clears diagnostic search focus, and `ArrowLeft` / `ArrowRight` / `Home` / `End` navigate workspace tabs.

---

## Local Development

Requirements: **Node.js 22+** and **npm**.

```bash
npm ci
npm run dev
```

Run the full verification pipeline (`typecheck`, `lint`, `test`, `build`):

```bash
npm run verify
```

Individual scripts in [package.json](./package.json):

- `npm run typecheck` — Strict TypeScript check (`tsc -b --noEmit`)
- `npm run lint` — ESLint with React Hooks and static zero-backend / zero-`innerHTML` guards
- `npm run test` — Vitest + Testing Library unit, integration, security, and UI suite
- `npm run build` — Production Vite bundle emitted to `dist/`
- `npm run preview` — Serve the production `dist/` build locally

---

## Cloudflare Pages Deployment

OpenEN16931 Studio builds into a purely static SPA bundle with zero backend functions or runtime environment variables:

- **Framework preset:** `Vite` (or `None`)
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node version:** `22`

---

## Project Tracking

See [BOARD.md](./BOARD.md) for the complete ticket and pull request history across `T0`–`Q2`.
