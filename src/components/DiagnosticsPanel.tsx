import { useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FileSearch,
  Search,
  X,
} from 'lucide-react';
import type { Diagnostic, DiagnosticSeverity, ValidationReport } from '../core';

export type DiagnosticFilter = 'all' | DiagnosticSeverity;

interface DiagnosticsPanelProps {
  report: ValidationReport | null;
  isValidating: boolean;
  selectedLine: number | null;
  filter: DiagnosticFilter;
  searchQuery: string;
  onFilterChange: (next: DiagnosticFilter) => void;
  onSearchChange: (next: string) => void;
  onSelectDiagnostic: (diagnostic: Diagnostic) => void;
}

export function DiagnosticsPanel({
  report,
  isValidating,
  selectedLine,
  filter,
  searchQuery,
  onFilterChange,
  onSearchChange,
  onSelectDiagnostic,
}: DiagnosticsPanelProps) {
  const counts = useMemo(() => {
    if (!report) {
      return { all: 0, fail: 0, warn: 0, pass: 0 };
    }
    return {
      all: report.diagnostics.length,
      fail: report.summary.failCount,
      warn: report.summary.warnCount,
      pass: report.summary.passCount,
    };
  }, [report]);

  const filteredDiagnostics = useMemo(() => {
    if (!report) {
      return [];
    }
    const q = searchQuery.trim().toLowerCase();
    return report.diagnostics.filter((diag) => {
      if (filter !== 'all' && diag.severity !== filter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        diag.id.toLowerCase().includes(q) ||
        diag.category.toLowerCase().includes(q) ||
        diag.message.toLowerCase().includes(q)
      );
    });
  }, [filter, report, searchQuery]);

  if (!report && !isValidating) {
    return (
      <section
        aria-labelledby="diagnostics-heading"
        className="bg-white border border-[#E2E8F0] rounded-md p-6 text-center flex flex-col items-center gap-2"
      >
        <div
          className="w-10 h-10 rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] flex items-center justify-center"
          aria-hidden="true"
        >
          <FileSearch className="w-5 h-5" />
        </div>
        <h2 id="diagnostics-heading" className="text-sm font-semibold text-[#0F172A]">
          No Diagnostics Yet
        </h2>
        <p className="text-xs text-[#475569] max-w-md">
          Upload or paste an EN 16931 XML document above, or pick one of the fictional DEMO samples
          to inspect XML syntax, business rules, and VAT calculations.
        </p>
      </section>
    );
  }

  const filterButtons: Array<{ id: DiagnosticFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'fail', label: 'Fail', count: counts.fail },
    { id: 'warn', label: 'Warn', count: counts.warn },
    { id: 'pass', label: 'Pass', count: counts.pass },
  ];

  return (
    <section
      aria-labelledby="diagnostics-heading"
      className="bg-white border border-[#E2E8F0] rounded-md p-4 sm:p-5 flex flex-col gap-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 id="diagnostics-heading" className="text-sm font-semibold text-[#0F172A]">
            Validation Diagnostics
          </h2>
          {isValidating ? (
            <span className="text-xs font-mono px-2 py-0.5 rounded border border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]">
              Running...
            </span>
          ) : null}
        </div>

        <div
          role="group"
          aria-label="Filter diagnostics by severity"
          className="flex items-center gap-1 flex-wrap"
        >
          {filterButtons.map((btn) => {
            const active = filter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(btn.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded border tabular-nums transition-colors ${
                  active
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {btn.label} ({btn.count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative">
        <Search
          className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <label htmlFor="diagnostic-search-input" className="sr-only">
          Search diagnostics
        </label>
        <input
          id="diagnostic-search-input"
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && searchQuery.length > 0) {
              e.stopPropagation();
              onSearchChange('');
            }
          }}
          placeholder="Search rule ID (e.g. BR-S-09), message, or category..."
          className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#0F766E]"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear diagnostic search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[#64748B] hover:text-[#0F172A]"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {filteredDiagnostics.length === 0 ? (
        <div className="border border-[#E2E8F0] rounded p-5 text-center bg-[#F8FAFC] flex flex-col items-center gap-2">
          <p className="text-xs sm:text-sm text-[#475569]">
            No diagnostics match the active filter and search query.
          </p>
          <button
            type="button"
            onClick={() => {
              onFilterChange('all');
              onSearchChange('');
            }}
            className="px-2.5 py-1 text-xs font-medium rounded border border-[#E2E8F0] bg-white text-[#0F766E] hover:border-[#0F766E]"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Diagnostic results">
          {filteredDiagnostics.map((diag, idx) => {
            const isSelected =
              selectedLine !== null && diag.location?.line === selectedLine;
            const style =
              diag.severity === 'fail'
                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#7F1D1D]'
                : diag.severity === 'warn'
                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]';

            const badgeStyle =
              diag.severity === 'fail'
                ? 'bg-[#B91C1C] text-white'
                : diag.severity === 'warn'
                  ? 'bg-[#B45309] text-white'
                  : 'bg-[#0F766E] text-white';

            return (
              <li
                key={`${diag.id}-${diag.location?.line ?? 'na'}-${idx}`}
                className={`border rounded-md p-3 flex flex-col gap-1.5 min-w-0 ${style} ${
                  isSelected ? 'ring-2 ring-[#0F766E]' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${badgeStyle}`}
                    >
                      {diag.severity === 'fail' ? (
                        <AlertCircle className="w-3 h-3" aria-hidden="true" />
                      ) : diag.severity === 'warn' ? (
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{diag.severity}</span>
                    </span>
                    <span className="font-mono text-xs font-semibold">{diag.id}</span>
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded border border-[#E2E8F0] bg-white text-[#475569]">
                      {diag.category}
                    </span>
                  </div>

                  {diag.location ? (
                    <button
                      type="button"
                      onClick={() => onSelectDiagnostic(diag)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono tabular-nums rounded border border-[#CBD5E1] bg-white text-[#0F766E] hover:border-[#0F766E] transition-colors shrink-0"
                    >
                      <span>
                        Line {diag.location.line}, Col {diag.location.column}
                      </span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <p className="text-xs sm:text-sm leading-relaxed break-words">{diag.message}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
