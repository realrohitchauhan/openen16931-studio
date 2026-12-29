# Handoff Log

- **Current ticket & branch:** `U3` on `feat/U3`
- **Completed tickets/steps:**
  - `T0` (#3), `C1` (#4), `C2` (#5), `C3` (#6), `C4` (#7), `U1` (#8), `U2` (#9) merged to `main`
  - Implemented `InvoicePreview` (`src/components/InvoicePreview.tsx`) with Seller/Buyer cards, `overflow-x-auto` line & VAT tables, `tabular-nums` monetary totals, and structured error fallback
  - Implemented zero-`innerHTML` `XmlSourceViewer` (`src/components/XmlSourceViewer.tsx`) with 1-indexed line gutter, diagnostic jump chips, active line highlight/scroll, and copy button
  - Removed unused 700 font weight in `src/main.tsx` and aligned `InvoicePreview` on `font-semibold` (`600`), eliminating lazy font 403s
  - Verified live browser side-by-side (`1280x800`) and stacked (`375x812`) views with 0 console errors and 0 horizontal overflow
- **Failed attempts / blockers:** None
- **Last verified command + result:** `npm run verify` exited 0 (typecheck 0, lint 0, test 39/39 passed across 11 files, build 545ms); `rg` zero-backend/zero-innerHTML check clean.
- **Exact next step/command:** Commit, push `feat/U3`, open PR to `main`, wait for CI, squash-and-merge, pull `main`, and start `U4`.
