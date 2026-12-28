import { FileCheck2, Lock, ShieldAlert } from 'lucide-react'

interface RoadmapItem {
  readonly id: string
  readonly title: string
  readonly scope: string
  readonly status: 'Ready' | 'Planned'
}

const ROADMAP_ITEMS: readonly RoadmapItem[] = [
  { id: 'T0', title: 'Bootstrap', scope: 'Vite, TypeScript strict, CI, flat UI tokens, zero-backend guard', status: 'Ready' },
  { id: 'C1', title: 'XML Parser', scope: 'Safe UBL 2.1 and CII syntax detection (no XXE)', status: 'Planned' },
  { id: 'C2', title: 'Rule Engine', scope: 'EN 16931 business rules, VAT, and arithmetic diagnostics', status: 'Planned' },
  { id: 'C3', title: 'Export Engine', scope: 'Human-readable HTML/PDF view, JSON summary, XML download', status: 'Planned' },
  { id: 'C4', title: 'Samples & Worker', scope: 'Sample datasets, RAM guard, Web Worker offloading', status: 'Planned' },
  { id: 'U1', title: 'App Shell', scope: 'Layout, shortcuts (Esc / Ctrl+K), mobile 375px, accessible roles', status: 'Planned' },
  { id: 'U2', title: 'Workbench', scope: 'Dropzone, live validation state, filterable diagnostics list', status: 'Planned' },
  { id: 'U3', title: 'Inspector', scope: 'Structured invoice preview and side-by-side XML source', status: 'Planned' },
  { id: 'U4', title: 'States & Export', scope: 'Empty/error states, privacy badge, export panel, disclaimer', status: 'Planned' },
  { id: 'Q1', title: 'QA Sweep', scope: 'Edge-case XML, XSS/XXE checks, mobile and accessibility audit', status: 'Planned' },
  { id: 'Q2', title: 'Release', scope: 'Production README, Cloudflare Pages config, final check', status: 'Planned' },
]

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-surface-subtle)] text-[var(--color-text)]">
      <header className="bg-[var(--color-surface)] border-b border-[var(--color-border)]">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[var(--color-accent)] text-white"
              aria-hidden="true"
            >
              <FileCheck2 className="h-4 w-4" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold tracking-tight text-[var(--color-text)]">
                  OpenEN16931 Studio
                </span>
                <span className="shrink-0 rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                  Beta
                </span>
              </div>
              <p className="truncate text-xs text-[var(--color-text-subtle)]">
                EN 16931 e-invoice workbench (UBL 2.1 / CII)
              </p>
            </div>
          </div>

          <div
            className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--color-accent)]"
            role="status"
          >
            <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Runs locally in browser</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <section
          aria-labelledby="studio-heading"
          className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6"
        >
          <p className="font-mono text-xs font-medium uppercase tracking-wide text-[var(--color-accent)] tabular-nums">
            T0 Bootstrap Complete
          </p>
          <h1
            id="studio-heading"
            className="mt-2 text-xl font-semibold tracking-tight text-[var(--color-text)] sm:text-2xl"
          >
            Browser-local EN 16931 validator, viewer, and exporter
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-text-muted)]">
            Validate, inspect, and export European e-invoices in UBL 2.1 and UN/CEFACT CII XML
            formats without uploading files to any server. Core parsing and validation modules are
            scheduled next on the project board.
          </p>

          <div
            role="note"
            className="mt-5 flex items-start gap-2.5 rounded border border-[var(--color-status-warn-border)] bg-[var(--color-status-warn-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-status-warn)]"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <p>
              <strong>Pre-check utility (beta):</strong> Output is intended for local pre-flight
              verification and does not constitute formal tax, accounting, or legal certification.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="roadmap-heading"
          className="mt-6 rounded border border-[var(--color-border)] bg-[var(--color-surface)]"
        >
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3 sm:px-6">
            <h2 id="roadmap-heading" className="text-sm font-semibold text-[var(--color-text)]">
              Delivery Pipeline
            </h2>
            <span className="font-mono text-xs text-[var(--color-text-subtle)] tabular-nums">
              1 / {ROADMAP_ITEMS.length} ready
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-medium text-[var(--color-text-subtle)]">
                  <th scope="col" className="px-4 py-2.5 sm:px-6">
                    ID
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Module
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 sm:table-cell">
                    Scope
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right sm:px-6">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {ROADMAP_ITEMS.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-[var(--color-border)] last:border-b-0"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-medium text-[var(--color-text)] tabular-nums sm:px-6">
                      {item.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-[var(--color-text)]">
                      {item.title}
                      <span className="mt-0.5 block whitespace-normal text-xs font-normal text-[var(--color-text-subtle)] sm:hidden">
                        {item.scope}
                      </span>
                    </td>
                    <td className="hidden px-4 py-2.5 text-xs text-[var(--color-text-muted)] sm:table-cell">
                      {item.scope}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right sm:px-6">
                      {item.status === 'Ready' ? (
                        <span className="inline-block rounded border border-[var(--color-status-pass-border)] bg-[var(--color-status-pass-bg)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-status-pass)]">
                          Ready
                        </span>
                      ) : (
                        <span className="inline-block rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-text-subtle)]">
                          Planned
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-3 text-xs text-[var(--color-text-subtle)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Zero-backend static app. No network requests, uploads, or telemetry.</p>
          <p className="font-mono tabular-nums">EN 16931-1 · UBL 2.1 · CII</p>
        </div>
      </footer>
    </div>
  )
}
