import { FileCheck2, FileWarning } from 'lucide-react';
import { DEMO_SAMPLES, type DemoSample } from '../core';

interface SampleSelectorProps {
  activeSampleId: DemoSample['id'] | null;
  onSelectSample: (sample: DemoSample) => void;
}

export function SampleSelector({
  activeSampleId,
  onSelectSample,
}: SampleSelectorProps) {
  return (
    <section
      aria-labelledby="samples-heading"
      className="bg-white border border-[#E2E8F0] rounded-md p-4 sm:p-5 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="samples-heading" className="text-sm font-semibold text-[#0F172A]">
            Fictional DEMO Samples
          </h2>
          <p className="text-xs text-[#475569]">
            Test EN 16931 rules instantly using built-in synthetic invoices.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {DEMO_SAMPLES.map((sample) => {
          const isActive = activeSampleId === sample.id;
          const isValidSample = sample.expectedOutcome === 'valid';
          return (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample)}
              aria-pressed={isActive}
              className={`text-left border rounded-md p-3 transition-colors flex flex-col gap-1.5 min-w-0 ${
                isActive
                  ? 'border-[#0F766E] bg-[#F0FDFA]'
                  : 'border-[#E2E8F0] bg-white hover:border-[#0F766E]/60 hover:bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] truncate">
                  {isValidSample ? (
                    <FileCheck2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                  ) : (
                    <FileWarning className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{sample.shortLabel}</span>
                </span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] shrink-0">
                  {sample.syntaxLabel}
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-snug line-clamp-2">
                {sample.description}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
