import { validateInvoiceXml, type ValidationReport } from '../core/validate-invoice';
import type { WorkerValidateRequest, WorkerValidateResponse } from './validator.worker';

export type ValidationExecutionMode = 'worker' | 'main-thread';

export interface ValidationExecutionResult {
  report: ValidationReport;
  executedIn: ValidationExecutionMode;
}

interface PendingJob {
  resolve: (result: ValidationExecutionResult) => void;
  reject: (reason?: unknown) => void;
  timeoutId: ReturnType<typeof setTimeout>;
  xml: string;
}

export interface ValidationWorkerClient {
  validate: (xml: string) => Promise<ValidationExecutionResult>;
  dispose: () => void;
}

export interface CreateValidationClientOptions {
  createWorker?: () => Worker;
  timeoutMs?: number;
}

function defaultCreateWorker(): Worker {
  return new Worker(new URL('./validator.worker.ts', import.meta.url), {
    type: 'module',
  });
}

export function createValidationClient(
  options?: CreateValidationClientOptions,
): ValidationWorkerClient {
  const workerFactory = options?.createWorker ?? defaultCreateWorker;
  const timeoutMs = options?.timeoutMs ?? 15_000;

  let worker: Worker | null = null;
  let workerUnavailable = options?.createWorker ? false : typeof Worker === 'undefined';
  let nextRequestId = 1;
  const pending = new Map<number, PendingJob>();

  const runOnMainThread = (xml: string): ValidationExecutionResult => ({
    report: validateInvoiceXml(xml),
    executedIn: 'main-thread',
  });

  const fallbackAllPending = () => {
    workerUnavailable = true;
    if (worker) {
      try {
        worker.terminate();
      } catch {
        // Ignore termination failure on dead worker
      }
      worker = null;
    }
    for (const [id, job] of pending.entries()) {
      clearTimeout(job.timeoutId);
      pending.delete(id);
      try {
        job.resolve(runOnMainThread(job.xml));
      } catch (err) {
        job.reject(err);
      }
    }
  };

  const ensureWorker = (): Worker | null => {
    if (workerUnavailable) {
      return null;
    }
    if (worker) {
      return worker;
    }
    try {
      const instance = workerFactory();
      instance.onmessage = (event: MessageEvent<WorkerValidateResponse>) => {
        const msg = event.data;
        if (!msg) {
          return;
        }
        const job = pending.get(msg.requestId);
        if (!job) {
          return;
        }
        clearTimeout(job.timeoutId);
        pending.delete(msg.requestId);
        if (msg.type === 'result') {
          job.resolve({ report: msg.report, executedIn: 'worker' });
        } else {
          // Graceful main-thread fallback if worker threw unexpectedly
          try {
            job.resolve(runOnMainThread(job.xml));
          } catch (err) {
            job.reject(err);
          }
        }
      };
      instance.onerror = () => {
        fallbackAllPending();
      };
      worker = instance;
      return worker;
    } catch {
      workerUnavailable = true;
      return null;
    }
  };

  return {
    validate: (xml: string): Promise<ValidationExecutionResult> => {
      const activeWorker = ensureWorker();
      if (!activeWorker) {
        return Promise.resolve(runOnMainThread(xml));
      }

      const requestId = nextRequestId++;
      return new Promise<ValidationExecutionResult>((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          const job = pending.get(requestId);
          if (!job) {
            return;
          }
          pending.delete(requestId);
          fallbackAllPending();
          try {
            resolve(runOnMainThread(xml));
          } catch (err) {
            reject(err);
          }
        }, timeoutMs);

        pending.set(requestId, { resolve, reject, timeoutId, xml });
        const req: WorkerValidateRequest = {
          requestId,
          type: 'validate',
          xml,
        };
        try {
          activeWorker.postMessage(req);
        } catch {
          clearTimeout(timeoutId);
          pending.delete(requestId);
          fallbackAllPending();
          try {
            resolve(runOnMainThread(xml));
          } catch (err) {
            reject(err);
          }
        }
      });
    },

    dispose: () => {
      for (const [id, job] of pending.entries()) {
        clearTimeout(job.timeoutId);
        pending.delete(id);
      }
      if (worker) {
        try {
          worker.terminate();
        } catch {
          // Ignore
        }
        worker = null;
      }
    },
  };
}
