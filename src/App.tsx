import { useState } from 'react';
import { AppShell, type StudioMetric, type StudioTab } from './components/AppShell';

const INITIAL_METRICS: readonly StudioMetric[] = [
  { label: 'Syntax / Format', value: 'Awaiting XML', detail: 'UBL 2.1 or CII D16B', tone: 'neutral' },
  { label: 'Rule Checks', value: '0 / 0', detail: 'Load a sample or XML file', tone: 'neutral' },
  { label: 'Findings', value: '0 Fail · 0 Warn', detail: 'EN 16931 pre-check', tone: 'neutral' },
  { label: 'Runtime', value: 'Browser RAM', detail: 'Zero backend requests', tone: 'pass' },
];

export function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('diagnostics');

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      metrics={INITIAL_METRICS}
    >
      {activeTab === 'diagnostics' ? (
        <section className="bg-white border border-[#E2E8F0] rounded-md p-5">
          <h2 className="text-base font-semibold text-[#0F172A]">
            EN 16931 Validation Workbench
          </h2>
          <p className="mt-1.5 text-sm text-[#475569] leading-relaxed max-w-2xl">
            Drop a UBL 2.1 Invoice/CreditNote or UN/CEFACT CII XML file, or pick a fictional DEMO
            sample to inspect rule diagnostics locally in browser memory.
          </p>
        </section>
      ) : null}

      {activeTab === 'preview' ? (
        <section className="bg-white border border-[#E2E8F0] rounded-md p-5">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Structured Invoice &amp; XML Source
          </h2>
          <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
            No invoice is currently loaded. Select or upload an XML document on the Validate tab to
            view Seller/Buyer details, line items, VAT breakdown, and annotated XML source.
          </p>
        </section>
      ) : null}

      {activeTab === 'export' ? (
        <section className="bg-white border border-[#E2E8F0] rounded-md p-5">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Client-Side Exports
          </h2>
          <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
            Load an XML invoice to generate an HTML/PDF printable sheet, normalized JSON summary, or
            clean XML download directly in browser memory.
          </p>
        </section>
      ) : null}
    </AppShell>
  );
}

export default App;
