import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildJsonDownloadPayload,
  buildXmlDownloadPayload,
  DEMO_SAMPLES,
  downloadExportPayload,
  printInvoiceReport,
  readFileWithRamGuard,
  type DemoSample,
  type Diagnostic,
  type RamGuardEvaluation,
  type ValidationReport,
} from './core';
import { AppShell, type StudioMetric, type StudioTab } from './components/AppShell';
import type { PaletteCommand } from './components/CommandPaletteModal';
import {
  DiagnosticsPanel,
  type DiagnosticFilter,
} from './components/DiagnosticsPanel';
import { DropzoneCard } from './components/DropzoneCard';
import { ExportPanel } from './components/ExportPanel';
import { InvoicePreview } from './components/InvoicePreview';
import { RamGuardDialog } from './components/RamGuardDialog';
import { SampleSelector } from './components/SampleSelector';
import { XmlSourceViewer } from './components/XmlSourceViewer';
import {
  createValidationClient,
  type ValidationExecutionMode,
  type ValidationWorkerClient,
} from './workers/validation-client';

interface PendingRamGuard {
  file: File;
  evaluation: RamGuardEvaluation;
}

export function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('diagnostics');
  const [rawXml, setRawXml] = useState<string>('');
  const [sourceLabel, setSourceLabel] = useState<string | null>(null);
  const [sourceBytes, setSourceBytes] = useState<number | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<DemoSample['id'] | null>(null);
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [executedIn, setExecutedIn] = useState<ValidationExecutionMode>('worker');
  const [fallbackReason, setFallbackReason] = useState<string | undefined>(undefined);
  const [isValidating, setIsValidating] = useState(false);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [selectedDiagnostic, setSelectedDiagnostic] = useState<Diagnostic | null>(null);
  const [diagnosticFilter, setDiagnosticFilter] = useState<DiagnosticFilter>('all');
  const [diagnosticSearch, setDiagnosticSearch] = useState<string>('');
  const [pendingGuard, setPendingGuard] = useState<PendingRamGuard | null>(null);

  const clientRef = useRef<ValidationWorkerClient | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    const client = createValidationClient();
    clientRef.current = client;
    return () => {
      client.dispose();
      clientRef.current = null;
    };
  }, []);

  const runValidation = useCallback(
    async (
      xml: string,
      label: string,
      byteLength: number,
      sampleId: DemoSample['id'] | null = null,
    ) => {
      const seq = ++requestSeqRef.current;
      setRawXml(xml);
      setSourceLabel(label);
      setSourceBytes(byteLength);
      setActiveSampleId(sampleId);
      setSelectedLine(null);
      setSelectedDiagnostic(null);
      setDiagnosticFilter('all');
      setDiagnosticSearch('');
      setIsValidating(true);

      const client = clientRef.current ?? createValidationClient();
      clientRef.current = client;

      try {
        const result = await client.validate(xml);
        if (seq !== requestSeqRef.current) {
          return;
        }
        setReport(result.report);
        setExecutedIn(result.executedIn);
        setFallbackReason(result.fallbackReason);
      } finally {
        if (seq === requestSeqRef.current) {
          setIsValidating(false);
        }
      }
    },
    [],
  );

  const handleSelectSample = useCallback(
    (sample: DemoSample) => {
      const bytes = new TextEncoder().encode(sample.xml).byteLength;
      void runValidation(sample.xml, sample.filename, bytes, sample.id);
    },
    [runValidation],
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      const outcome = await readFileWithRamGuard(file);
      if (outcome.status === 'blocked' || outcome.status === 'confirm-needed') {
        setPendingGuard({ file, evaluation: outcome.evaluation });
        return;
      }
      await runValidation(outcome.text, file.name, file.size, null);
    },
    [runValidation],
  );

  const handleProceedGuardedFile = useCallback(async () => {
    if (!pendingGuard) {
      return;
    }
    const { file } = pendingGuard;
    setPendingGuard(null);
    const outcome = await readFileWithRamGuard(file, { allowWarned: true });
    if (outcome.status === 'loaded') {
      await runValidation(outcome.text, file.name, file.size, null);
    }
  }, [pendingGuard, runValidation]);

  const handleXmlSubmitted = useCallback(
    (xml: string, label: string) => {
      const bytes = new TextEncoder().encode(xml).byteLength;
      void runValidation(xml, label, bytes, null);
    },
    [runValidation],
  );

  const handleClear = useCallback(() => {
    requestSeqRef.current++;
    setRawXml('');
    setSourceLabel(null);
    setSourceBytes(null);
    setActiveSampleId(null);
    setReport(null);
    setFallbackReason(undefined);
    setSelectedLine(null);
    setSelectedDiagnostic(null);
    setDiagnosticFilter('all');
    setDiagnosticSearch('');
    setIsValidating(false);
  }, []);

  const handleSelectDiagnostic = useCallback((diagnostic: Diagnostic) => {
    if (diagnostic.location?.line) {
      setSelectedLine(diagnostic.location.line);
      setSelectedDiagnostic(diagnostic);
      setActiveTab('preview');
    }
  }, []);

  const handleSelectXmlLine = useCallback(
    (line: number) => {
      setSelectedLine(line);
      const match =
        report?.diagnostics.find((d) => d.location?.line === line && d.severity !== 'pass') ??
        report?.diagnostics.find((d) => d.location?.line === line) ??
        null;
      setSelectedDiagnostic(match);
    },
    [report],
  );

  const metrics = useMemo<StudioMetric[]>(() => {
    if (!report) {
      return [
        {
          label: 'Syntax / Format',
          value: 'Awaiting XML',
          detail: 'UBL 2.1 or CII D16B',
          tone: 'neutral',
        },
        {
          label: 'Rule Checks',
          value: '0 / 0',
          detail: 'Load a sample or XML file',
          tone: 'neutral',
        },
        {
          label: 'Findings',
          value: '0 Fail · 0 Warn',
          detail: 'EN 16931 pre-check',
          tone: 'neutral',
        },
        {
          label: 'Runtime',
          value: 'Browser RAM',
          detail: 'Zero backend requests',
          tone: 'pass',
        },
      ];
    }

    const formatLabel = report.format?.format
      ? report.format.format === 'UBL_INVOICE'
        ? 'UBL 2.1 Invoice'
        : report.format.format === 'UBL_CREDIT_NOTE'
          ? 'UBL 2.1 CreditNote'
          : 'UN/CEFACT CII'
      : 'XML Rejected';

    const statusTone: StudioMetric['tone'] =
      report.summary.status === 'valid'
        ? 'pass'
        : report.summary.status === 'valid-with-warnings'
          ? 'warn'
          : 'fail';

    return [
      {
        label: 'Syntax / Format',
        value: formatLabel,
        detail: report.invoice?.id
          ? `ID: ${report.invoice.id}`
          : `${report.nodeCount} XML nodes`,
        tone: report.format?.supported ? 'neutral' : 'fail',
      },
      {
        label: 'Rule Checks',
        value: `${report.summary.passCount} / ${report.summary.totalChecks}`,
        detail:
          report.summary.status === 'valid'
            ? 'All checks passed'
            : report.summary.status === 'valid-with-warnings'
              ? 'Passed with warnings'
              : 'Actionable issues found',
        tone: statusTone,
      },
      {
        label: 'Findings',
        value: `${report.summary.failCount} Fail · ${report.summary.warnCount} Warn`,
        detail: report.invoice?.totals.payableAmount !== null &&
          report.invoice?.totals.payableAmount !== undefined
          ? `Due: ${report.invoice.totals.payableAmount.toFixed(2)} ${report.invoice.currencyCode ?? ''}`
          : 'Click any finding to inspect',
        tone: statusTone,
      },
      {
        label: 'Runtime',
        value: executedIn === 'worker' ? 'Web Worker' : 'Main Thread',
        detail:
          executedIn === 'worker'
            ? `${report.parseTimeMs.toFixed(1)} ms · Browser RAM`
            : `${report.parseTimeMs.toFixed(1)} ms · ${fallbackReason ?? 'Fallback'}`,
        tone: 'pass',
      },
    ];
  }, [executedIn, fallbackReason, report]);

  const extraCommands = useMemo<PaletteCommand[]>(() => {
    const sampleCommands: PaletteCommand[] = DEMO_SAMPLES.map((sample) => ({
      id: `sample-${sample.id}`,
      label: `Load ${sample.label}`,
      description: sample.description,
      group: 'Samples',
      onSelect: () => {
        handleSelectSample(sample);
        setActiveTab('diagnostics');
      },
    }));
    return [
      ...sampleCommands,
      ...(report && rawXml
        ? [
            ...(report.invoice
              ? [
                  {
                    id: 'export-print-pdf',
                    label: 'Print / Save Invoice PDF',
                    description: 'Open strictly escaped print sheet for PDF export',
                    group: 'Actions' as const,
                    onSelect: () => {
                      printInvoiceReport(report);
                    },
                  },
                ]
              : []),
            {
              id: 'export-json',
              label: 'Download Normalized JSON Summary',
              description: 'Save validated EN 16931 summary & diagnostics as JSON',
              group: 'Actions' as const,
              onSelect: () => {
                downloadExportPayload(buildJsonDownloadPayload(report));
              },
            },
            {
              id: 'export-xml',
              label: 'Download Source XML',
              description: 'Save the loaded XML document locally',
              group: 'Actions' as const,
              onSelect: () => {
                downloadExportPayload(buildXmlDownloadPayload(rawXml, report));
              },
            },
          ]
        : []),
      ...(sourceLabel
        ? [
            {
              id: 'action-clear',
              label: 'Clear loaded invoice',
              description: 'Reset workbench and clear XML from memory',
              group: 'Actions' as const,
              onSelect: handleClear,
            },
          ]
        : []),
    ];
  }, [handleClear, handleSelectSample, rawXml, report, sourceLabel]);

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      metrics={metrics}
      extraCommands={extraCommands}
      onEscape={() => {
        if (pendingGuard) {
          setPendingGuard(null);
        }
      }}
    >
      {activeTab === 'diagnostics' ? (
        <>
          <DropzoneCard
            activeLabel={sourceLabel}
            activeBytes={sourceBytes}
            isValidating={isValidating}
            onFileSelected={(file) => {
              void handleFileSelected(file);
            }}
            onXmlSubmitted={handleXmlSubmitted}
            onClear={handleClear}
          />
          <SampleSelector
            activeSampleId={activeSampleId}
            onSelectSample={handleSelectSample}
          />
          <DiagnosticsPanel
            report={report}
            isValidating={isValidating}
            selectedLine={selectedLine}
            filter={diagnosticFilter}
            searchQuery={diagnosticSearch}
            onFilterChange={setDiagnosticFilter}
            onSearchChange={setDiagnosticSearch}
            onSelectDiagnostic={handleSelectDiagnostic}
          />
        </>
      ) : null}

      {activeTab === 'preview' ? (
        <div
          className={
            rawXml
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start min-w-0'
              : 'min-w-0'
          }
        >
          <div className={rawXml ? 'lg:col-span-6 min-w-0' : 'min-w-0'}>
            <InvoicePreview
              report={report}
              onJumpToDiagnostics={() => setActiveTab('diagnostics')}
            />
          </div>
          {rawXml ? (
            <div className="lg:col-span-6 min-w-0">
              <XmlSourceViewer
                rawXml={rawXml}
                filename={sourceLabel}
                diagnostics={report?.diagnostics ?? []}
                selectedLine={selectedLine}
                selectedDiagnostic={selectedDiagnostic}
                onSelectLine={handleSelectXmlLine}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {activeTab === 'export' ? (
        <ExportPanel
          report={report}
          rawXml={rawXml}
          onJumpToDiagnostics={() => setActiveTab('diagnostics')}
        />
      ) : null}

      {pendingGuard ? (
        <RamGuardDialog
          filename={pendingGuard.file.name}
          evaluation={pendingGuard.evaluation}
          onCancel={() => setPendingGuard(null)}
          onProceed={
            pendingGuard.evaluation.action === 'warn'
              ? () => {
                  void handleProceedGuardedFile();
                }
              : undefined
          }
        />
      ) : null}
    </AppShell>
  );
}

export default App;
