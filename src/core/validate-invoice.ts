import type { Diagnostic } from './diagnostics';
import { extractNormalizedInvoice } from './extractor';
import { detectInvoiceFormat, type FormatDetectionResult } from './format-detector';
import type { NormalizedInvoice } from './invoice-model';
import { validateNormalizedInvoice } from './validator';
import { parseXml } from './xml-parser';

export interface ValidationSummary {
  status: 'valid' | 'valid-with-warnings' | 'invalid';
  failCount: number;
  warnCount: number;
  passCount: number;
  totalChecks: number;
}

export interface ValidationReport {
  ok: boolean;
  summary: ValidationSummary;
  format: FormatDetectionResult | null;
  invoice: NormalizedInvoice | null;
  diagnostics: Diagnostic[];
  nodeCount: number;
  parseTimeMs: number;
}

function buildSummary(diagnostics: readonly Diagnostic[]): ValidationSummary {
  let failCount = 0;
  let warnCount = 0;
  let passCount = 0;
  for (const diag of diagnostics) {
    if (diag.severity === 'fail') {
      failCount++;
    } else if (diag.severity === 'warn') {
      warnCount++;
    } else {
      passCount++;
    }
  }
  const status: ValidationSummary['status'] =
    failCount > 0 ? 'invalid' : warnCount > 0 ? 'valid-with-warnings' : 'valid';
  return {
    status,
    failCount,
    warnCount,
    passCount,
    totalChecks: diagnostics.length,
  };
}

export function validateInvoiceXml(xml: string): ValidationReport {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsed = () =>
    Math.max(
      0,
      Math.round(
        ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt) *
          100,
      ) / 100,
    );

  const parsed = parseXml(xml);
  if (!parsed.ok || !parsed.root) {
    const diagnostics = parsed.diagnostics;
    return {
      ok: false,
      summary: buildSummary(diagnostics),
      format: null,
      invoice: null,
      diagnostics,
      nodeCount: parsed.nodeCount,
      parseTimeMs: elapsed(),
    };
  }

  const format = detectInvoiceFormat(parsed.root);
  if (!format.supported) {
    const diagnostics = [...format.diagnostics];
    return {
      ok: false,
      summary: buildSummary(diagnostics),
      format,
      invoice: null,
      diagnostics,
      nodeCount: parsed.nodeCount,
      parseTimeMs: elapsed(),
    };
  }

  const invoice = extractNormalizedInvoice(parsed.root, format);
  const businessDiagnostics = validateNormalizedInvoice(invoice);
  const diagnostics = [...format.diagnostics, ...businessDiagnostics];
  const summary = buildSummary(diagnostics);

  return {
    ok: summary.failCount === 0,
    summary,
    format,
    invoice,
    diagnostics,
    nodeCount: parsed.nodeCount,
    parseTimeMs: elapsed(),
  };
}
