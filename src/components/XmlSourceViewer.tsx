import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, FileCode2 } from 'lucide-react';
import type { Diagnostic } from '../core';

interface XmlSourceViewerProps {
  rawXml: string;
  filename: string | null;
  diagnostics: readonly Diagnostic[];
  selectedLine: number | null;
  selectedDiagnostic: Diagnostic | null;
  onSelectLine: (line: number) => void;
}

const MAX_DIRECT_LINES = 5000;

export function XmlSourceViewer({
  rawXml,
  filename,
  diagnostics,
  selectedLine,
  selectedDiagnostic,
  onSelectLine,
}: XmlSourceViewerProps) {
  const [copied, setCopied] = useState(false);
  const [showAllLines, setShowAllLines] = useState(false);
  const lineRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const lines = useMemo(() => {
    if (!rawXml) {
      return [];
    }
    const normalized = rawXml.startsWith('\uFEFF') ? rawXml.slice(1) : rawXml;
    return normalized.replace(/\r\n?/g, '\n').split('\n');
  }, [rawXml]);

  const diagnosticsByLine = useMemo(() => {
    const map = new Map<number, Diagnostic[]>();
    for (const d of diagnostics) {
      const line = d.location?.line;
      if (!line) {
        continue;
      }
      const existing = map.get(line) ?? [];
      existing.push(d);
      map.set(line, existing);
    }
    return map;
  }, [diagnostics]);

  const issueJumps = useMemo(() => {
    return diagnostics.filter(
      (d) => (d.severity === 'fail' || d.severity === 'warn') && d.location?.line,
    );
  }, [diagnostics]);

  useEffect(() => {
    if (selectedLine === null) {
      return;
    }
    const target = lineRefs.current[selectedLine];
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [selectedLine, lines]);

  if (!rawXml) {
    return null;
  }

  const visibleLimit = showAllLines
    ? lines.length
    : Math.max(MAX_DIRECT_LINES, selectedLine !== null ? selectedLine + 200 : 0);
  const isTruncated = !showAllLines && lines.length > visibleLimit;
  const visibleLines = isTruncated ? lines.slice(0, visibleLimit) : lines;

  const handleCopy = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(rawXml);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch {
        setCopied(false);
      }
    }
  };

  return (
    <section
      aria-labelledby="xml-viewer-heading"
      className="bg-white border border-[#E2E8F0] rounded-md flex flex-col min-w-0 overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h3 id="xml-viewer-heading" className="text-xs font-semibold text-[#0F172A] truncate">
              XML Source {filename ? `(${filename})` : ''}
            </h3>
            <p className="text-[11px] font-mono tabular-nums text-[#64748B]">
              {lines.length} lines
              {selectedLine ? ` · Highlighted line ${selectedLine}` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            void handleCopy();
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0F766E] hover:text-[#0F766E]"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy XML</span>
            </>
          )}
        </button>
      </div>

      {issueJumps.length > 0 ? (
        <div className="px-4 py-2 border-b border-[#E2E8F0] bg-[#FEF2F2] flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[#991B1B] mr-1">
            Jump to finding:
          </span>
          {issueJumps.map((issue, idx) => {
            const lineNum = issue.location!.line;
            const active = selectedLine === lineNum;
            return (
              <button
                key={`${issue.id}-${lineNum}-${idx}`}
                type="button"
                onClick={() => onSelectLine(lineNum)}
                className={`px-2 py-0.5 text-[11px] font-mono tabular-nums rounded border transition-colors ${
                  active
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#FECACA] bg-white text-[#B91C1C] hover:border-[#B91C1C]'
                }`}
              >
                {issue.id} (L{lineNum})
              </button>
            );
          })}
        </div>
      ) : null}

      {selectedDiagnostic ? (
        <div
          role="status"
          className={`px-4 py-2 border-b text-xs leading-relaxed ${
            selectedDiagnostic.severity === 'fail'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
              : selectedDiagnostic.severity === 'warn'
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#78350F]'
                : 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
          }`}
        >
          {selectedDiagnostic.message}
        </div>
      ) : null}

      <div
        role="region"
        aria-label="Line-numbered XML source code"
        tabIndex={0}
        className="overflow-auto max-h-[680px] font-mono text-xs leading-5 bg-white"
      >
        <div className="min-w-max">
          {visibleLines.map((lineText, idx) => {
            const lineNumber = idx + 1;
            const isHighlighted = selectedLine === lineNumber;
            const lineDiags = diagnosticsByLine.get(lineNumber) ?? [];
            const hasFail = lineDiags.some((d) => d.severity === 'fail');
            const hasWarn = !hasFail && lineDiags.some((d) => d.severity === 'warn');

            const rowClass = isHighlighted
              ? 'bg-[#CCFBF1] border-l-4 border-[#0F766E]'
              : hasFail
                ? 'bg-[#FEF2F2]/80 border-l-4 border-[#B91C1C]'
                : hasWarn
                  ? 'bg-[#FFFBEB]/80 border-l-4 border-[#B45309]'
                  : 'border-l-4 border-transparent hover:bg-[#F8FAFC]';

            return (
              <div
                key={lineNumber}
                ref={(el) => {
                  lineRefs.current[lineNumber] = el;
                }}
                data-line={lineNumber}
                data-highlighted={isHighlighted ? 'true' : 'false'}
                className={`flex items-stretch ${rowClass}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectLine(lineNumber)}
                  aria-label={`XML line ${lineNumber}`}
                  className="w-12 shrink-0 px-2 py-0.5 text-right select-none tabular-nums text-[#64748B] border-r border-[#E2E8F0] bg-[#F8FAFC]/80 hover:text-[#0F766E]"
                >
                  {lineNumber}
                </button>
                <span className="px-3 py-0.5 whitespace-pre text-[#0F172A]">
                  {lineText.length > 0 ? lineText : ' '}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {isTruncated ? (
        <div className="px-4 py-2 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2 text-xs text-[#475569]">
          <span>
            Showing first {visibleLimit} of {lines.length} lines for browser responsiveness.
          </span>
          <button
            type="button"
            onClick={() => setShowAllLines(true)}
            className="px-2.5 py-1 rounded border border-[#E2E8F0] bg-white text-[#0F766E] font-medium hover:border-[#0F766E]"
          >
            Show All Lines
          </button>
        </div>
      ) : null}
    </section>
  );
}
