import { ShieldCheck, FileCode2, Info } from 'lucide-react';

export function App() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      <header className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded border border-[#0F766E] bg-[#0F766E] text-white flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <FileCode2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold tracking-tight text-[#0F172A] truncate">
                OpenEN16931 Studio
              </h1>
              <p className="text-xs text-[#475569] truncate">
                UBL 2.1 &amp; UN/CEFACT CII Validator
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Browser-Local Only</span>
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        <section
          aria-labelledby="workbench-heading"
          className="bg-white border border-[#E2E8F0] rounded-md p-6"
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="workbench-heading" className="text-lg font-semibold text-[#0F172A]">
                EN 16931 E-Invoice Workbench
              </h2>
              <span className="text-xs font-mono tabular-nums px-2 py-0.5 border border-[#E2E8F0] rounded bg-[#F8FAFC] text-[#475569]">
                Beta v0.1.0
              </span>
            </div>
            <p className="text-sm text-[#475569] max-w-2xl leading-relaxed">
              Validate, inspect, and export European EN 16931 electronic invoices (UBL 2.1
              Invoice/CreditNote and UN/CEFACT CII) directly in browser memory. Zero files leave
              your device.
            </p>
            <div className="mt-2 p-4 border border-dashed border-[#CBD5E1] rounded bg-[#F8FAFC] text-sm text-[#475569]">
              Core XML parser, EN 16931 rule engine, structured preview, and client-side exporter
              will mount here in upcoming tickets.
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
          <div className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
            <span>
              Client-side beta pre-check utility. Not formal tax, legal, or regulatory
              certification.
            </span>
          </div>
          <span className="font-mono tabular-nums text-[#64748B]">Zero network calls</span>
        </div>
      </footer>
    </div>
  );
}
export default App;
