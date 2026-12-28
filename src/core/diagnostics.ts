export type DiagnosticSeverity = 'error' | 'warning' | 'info'

export interface Diagnostic {
  readonly ruleId: string
  readonly severity: DiagnosticSeverity
  readonly whatFailed: string
  readonly expected: string
  readonly fix: string
  readonly message: string
  readonly line?: number
  readonly column?: number
  readonly path?: string
}

export interface CreateDiagnosticInput {
  readonly ruleId: string
  readonly severity: DiagnosticSeverity
  readonly whatFailed: string
  readonly expected: string
  readonly fix: string
  readonly line?: number
  readonly column?: number
  readonly path?: string
}

function stripTrailingPunctuation(text: string): string {
  return text.trim().replace(/[.\s]+$/, '')
}

export function formatDiagnosticMessage(
  ruleId: string,
  whatFailed: string,
  expected: string,
  fix: string,
): string {
  const cleanWhat = stripTrailingPunctuation(whatFailed)
  const cleanExpected = stripTrailingPunctuation(expected)
  const cleanFix = stripTrailingPunctuation(fix)
  return `[${ruleId}] — ${cleanWhat}. Expected: ${cleanExpected}. Fix: ${cleanFix}.`
}

export function createDiagnostic(input: CreateDiagnosticInput): Diagnostic {
  const message = formatDiagnosticMessage(
    input.ruleId,
    input.whatFailed,
    input.expected,
    input.fix,
  )
  return {
    ruleId: input.ruleId,
    severity: input.severity,
    whatFailed: input.whatFailed,
    expected: input.expected,
    fix: input.fix,
    message,
    ...(input.line !== undefined ? { line: input.line } : {}),
    ...(input.column !== undefined ? { column: input.column } : {}),
    ...(input.path !== undefined ? { path: input.path } : {}),
  }
}
