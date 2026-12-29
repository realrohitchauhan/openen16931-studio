export type DiagnosticSeverity = 'fail' | 'warn' | 'pass';

export type DiagnosticCategory =
  | 'syntax'
  | 'format'
  | 'profile'
  | 'business-rule'
  | 'arithmetic'
  | 'vat';

export interface DiagnosticLocation {
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  xpath?: string;
}

export interface Diagnostic {
  id: string;
  severity: DiagnosticSeverity;
  category: DiagnosticCategory;
  whatFailed: string;
  expected: string;
  fix: string;
  message: string;
  location?: DiagnosticLocation;
}

function ensureSentence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return 'Unspecified.';
  }
  const last = trimmed[trimmed.length - 1];
  if (last === '.' || last === '!' || last === '?') {
    return trimmed;
  }
  return `${trimmed}.`;
}

export function formatDiagnosticMessage(
  id: string,
  whatFailed: string,
  expected: string,
  fix: string,
): string {
  return `[${id}] — ${ensureSentence(whatFailed)} Expected: ${ensureSentence(expected)} Fix: ${ensureSentence(fix)}`;
}

export interface DiagnosticInput {
  id: string;
  severity: DiagnosticSeverity;
  category: DiagnosticCategory;
  whatFailed: string;
  expected: string;
  fix: string;
  location?: DiagnosticLocation;
}

export function createDiagnostic(input: DiagnosticInput): Diagnostic {
  return {
    id: input.id,
    severity: input.severity,
    category: input.category,
    whatFailed: input.whatFailed,
    expected: input.expected,
    fix: input.fix,
    message: formatDiagnosticMessage(
      input.id,
      input.whatFailed,
      input.expected,
      input.fix,
    ),
    ...(input.location ? { location: input.location } : {}),
  };
}
