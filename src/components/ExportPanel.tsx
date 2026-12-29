import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileText,
  Info,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import {
  buildHtmlDownloadPayload,
  buildJsonDownloadPayload,
  buildXmlDownloadPayload,
  downloadExportPayload,
  formatByteSize,
  printInvoiceReport,
  type ValidationReport,
} from '../core';

interface ExportPanelProps {
  report: ValidationReport | null;
  rawXml: string;
  onJumpToDiagnostics: () => void;
}

export function ExportPanel({
  report,
  rawXml,
  onJumpToDiagnostics,
}: ExportPanelProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [showJsonPreview, setShowJsonPreview] = useState(false);

  const payloads = useMemo(() => {
    if (!report || !rawXml) {
      return null;
    }
    return {
      html: report.invoice ? buildHtmlDownloadPayload(report) : null,
      json: buildJsonDownloadPayload(report),
      xml: buildXmlDownloadPayload(rawXml, report),
    };
  }, [rawXml, report]);

  if (!report || !rawXml || !payloads) {
    return (
      <section className="bg-white border border-[#E2E8F0] rounded-md p-6 text-center flex flex-col items-center gap-2.5">
        <div
          className="w-10 h-10 rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] flex items-center justify-center"
          aria-hidden="true"
        >
          <Download className="w-5 h-5" />
        </div>
        <h2 className="text-sm font-semibold text-[#0F172A]">Client-Side Exports</h2>
        <p className="text-xs text-[#475569] max-w-md">
          No XML invoice is currently loaded. Validate a UBL 2.1 or CII document first to generate
          a printable HTML/PDF view, normalized JSON summary, or XML download locally.
        </p>
        <button
          type="button"
          onClick={onJumpToDiagnostics}
          className="px-3 py-1.5 text-xs font-medium rounded border border-[#0F766E] bg-[#0F766E] text-white hover:bg-[#0D5E57]"
        >
          Go to Validate &amp; Diagnostics
        </button>
      </section>
    );
  }

  const hasInvoice = Boolean(report.invoice);

  const handleCopyJson = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(payloads.json.content);
        setCopiedJson(true);
        setTimeout(() => setCopiedJson(false), 1500);
      } catch {
        setCopiedJson(false);
      }
    }
  };

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <section
        aria-labelledby="export-heading"
        className="bg-white border border-[#E2E8F0] rounded-md p-4 sm:p-5 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
          <div className="min-w-0">
            <h2 id="export-heading" className="text-base font-semibold text-[#0F172A]">
              Client-Side Exports
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Generate escaped print views and structured summaries directly from browser memory.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Local Blob Export · Zero Upload</span>
          </span>
        </div>

        {!hasInvoice ? (
          <div
            role="alert"
            className="border border-[#FECACA] bg-[#FEF2F2] text-[#7F1D1D] rounded-md p-3.5 flex items-start gap-2.5 text-xs leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-semibold text-[#991B1B]">
                Printable invoice layout disabled due to XML / format failure
              </div>
              <div className="mt-0.5">
                You can still download the normalized JSON diagnostic report or raw XML file below.
              </div>
            </div>
          </div>
        ) : report.summary.failCount > 0 ? (
          <div
            role="status"
            className="border border-[#FDE68A] bg-[#FFFBEB] text-[#78350F] rounded-md p-3.5 flex items-start gap-2.5 text-xs leading-relaxed"
          >
            <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              This invoice currently has{' '}
              <span className="font-semibold tabular-nums">
                {report.summary.failCount} rule failure(s)
              </span>
              . Printable HTML/PDF and JSON exports will clearly include those pre-check findings.
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="border border-[#E2E8F0] rounded-md p-4 bg-[#F8FAFC] flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                  <Printer className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  <span>Print / Save as PDF</span>
                </div>
                <span className="text-[11px] font-mono text-[#64748B]">CSP Locked</span>
              </div>
              <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                Opens the browser print dialog using a strictly HTML-escaped, script-free invoice
                sheet ready for PDF saving.
              </p>
            </div>
            <button
              type="button"
              disabled={!hasInvoice}
              onClick={() => {
                const ok = printInvoiceReport(report);
                setStatusMessage(
                  ok
                    ? 'Prepared strictly escaped invoice view for browser print / Save as PDF.'
                    : 'Print dialog is unavailable in this environment.',
                );
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded border border-[#0F766E] bg-[#0F766E] text-white hover:bg-[#0D5E57] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          </div>

          <div className="border border-[#E2E8F0] rounded-md p-4 bg-[#F8FAFC] flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                  <FileText className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  <span>Download Printable HTML</span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                  {payloads.html ? formatByteSize(payloads.html.byteSize) : 'Unavailable'}
                </span>
              </div>
              <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                Self-contained single-file HTML invoice report with inline flat styling and zero
                external requests.
              </p>
            </div>
            <button
              type="button"
              disabled={!payloads.html}
              onClick={() => {
                if (!payloads.html) {
                  return;
                }
                downloadExportPayload(payloads.html);
                setStatusMessage(`Downloaded ${payloads.html.filename}`);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#0F766E] hover:text-[#0F766E] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download HTML</span>
            </button>
          </div>

          <div className="border border-[#E2E8F0] rounded-md p-4 bg-[#F8FAFC] flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                  <FileJson className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  <span>Normalized JSON Summary</span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                  {formatByteSize(payloads.json.byteSize)}
                </span>
              </div>
              <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                Canonical EN 16931 summary (parties, lines, VAT breakdown, totals, and rule
                diagnostics) formatted as JSON.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  downloadExportPayload(payloads.json);
                  setStatusMessage(`Downloaded ${payloads.json.filename}`);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#0F766E] hover:text-[#0F766E] transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download JSON</span>
              </button>
              <button
                type="button"
                aria-expanded={showJsonPreview}
                onClick={() => setShowJsonPreview((prev) => !prev)}
                className="px-3 py-2 text-xs font-medium rounded border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0F172A]"
              >
                {showJsonPreview ? 'Hide JSON' : 'Inspect JSON'}
              </button>
            </div>
          </div>

          <div className="border border-[#E2E8F0] rounded-md p-4 bg-[#F8FAFC] flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                  <FileCode2 className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  <span>Download XML Document</span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                  {formatByteSize(payloads.xml.byteSize)}
                </span>
              </div>
              <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                Save the active UBL 2.1 or CII XML buffer locally as{' '}
                <span className="font-mono">{payloads.xml.filename}</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadExportPayload(payloads.xml);
                setStatusMessage(`Downloaded ${payloads.xml.filename}`);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#0F766E] hover:text-[#0F766E] transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download XML</span>
            </button>
          </div>
        </div>

        {statusMessage ? (
          <div
            role="status"
            className="border border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] rounded px-3 py-2 text-xs font-medium"
          >
            {statusMessage}
          </div>
        ) : null}

        {showJsonPreview ? (
          <div className="border border-[#E2E8F0] rounded-md overflow-hidden bg-white">
            <div className="px-3.5 py-2 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-medium text-[#334155]">
                {payloads.json.filename}
              </span>
              <button
                type="button"
                onClick={() => {
                  void handleCopyJson();
                }}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0F766E]"
              >
                {copiedJson ? (
                  <>
                    <Check className="w-3 h-3 text-[#0F766E]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3.5 text-xs font-mono text-[#0F172A] overflow-auto max-h-72 leading-relaxed">
              {payloads.json.content}
            </pre>
          </div>
        ) : null}

        <div className="border-t border-[#E2E8F0] pt-3 flex items-start gap-2 text-xs text-[#64748B]">
          <Info className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            Beta Pre-Check Notice: OpenEN16931 Studio validates core EN 16931 syntax, fields,
            arithmetic, and VAT rounding locally for pre-submission inspection. It does not replace
            accredited PEPPOL / national e-invoicing Schematron certification or formal tax and
            legal review.
          </p>
        </div>
      </section>
    </div>
  );
}
