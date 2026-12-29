import { validateInvoiceXml, type ValidationReport } from '../core/validate-invoice';

export interface WorkerValidateRequest {
  requestId: number;
  type: 'validate';
  xml: string;
}

export type WorkerValidateResponse =
  | {
      requestId: number;
      type: 'result';
      report: ValidationReport;
    }
  | {
      requestId: number;
      type: 'error';
      error: string;
    };

interface MinimalWorkerScope {
  onmessage: ((event: MessageEvent<WorkerValidateRequest>) => void) | null;
  postMessage: (message: WorkerValidateResponse) => void;
}

const workerScope = self as unknown as MinimalWorkerScope;

workerScope.onmessage = (event: MessageEvent<WorkerValidateRequest>) => {
  const payload = event.data;
  if (!payload || payload.type !== 'validate') {
    return;
  }
  try {
    const report = validateInvoiceXml(payload.xml);
    workerScope.postMessage({
      requestId: payload.requestId,
      type: 'result',
      report,
    });
  } catch (err) {
    workerScope.postMessage({
      requestId: payload.requestId,
      type: 'error',
      error: err instanceof Error ? err.message : 'Unexpected worker validation failure',
    });
  }
};
