import { describe, expect, it } from 'vitest';
import {
  DEMO_BROKEN_VAT_XML,
  DEMO_CII_VALID_XML,
  DEMO_UBL_VALID_XML,
  validateInvoiceXml,
} from '../../src/core';
import { createValidationClient } from '../../src/workers/validation-client';
import type { WorkerValidateRequest, WorkerValidateResponse } from '../../src/workers/validator.worker';

describe('C4 Web Worker validation client + main-thread fallback', () => {
  it('falls back cleanly to main-thread validation when Worker is unavailable', async () => {
    const client = createValidationClient();

    const ubl = await client.validate(DEMO_UBL_VALID_XML);
    expect(ubl.executedIn).toBe('main-thread');
    expect(ubl.report.ok).toBe(true);

    const cii = await client.validate(DEMO_CII_VALID_XML);
    expect(cii.executedIn).toBe('main-thread');
    expect(cii.report.ok).toBe(true);

    const xxe = await client.validate('<!DOCTYPE x [<!ENTITY a "b">]><Invoice/>');
    expect(xxe.executedIn).toBe('main-thread');
    expect(xxe.report.ok).toBe(false);
    expect(xxe.report.diagnostics[0]?.id).toBe('XML-003');

    client.dispose();
  });

  it('executes validation through Worker when Worker succeeds and falls back on Worker error', async () => {
    let terminated = false;
    const mockWorker = {
      onmessage: null as ((ev: MessageEvent<WorkerValidateResponse>) => void) | null,
      onerror: null as ((ev: Event) => void) | null,
      postMessage: (data: WorkerValidateRequest) => {
        const report = validateInvoiceXml(data.xml);
        queueMicrotask(() => {
          mockWorker.onmessage?.({
            data: { requestId: data.requestId, type: 'result', report },
          } as MessageEvent<WorkerValidateResponse>);
        });
      },
      terminate: () => {
        terminated = true;
      },
    } as unknown as Worker;

    const client = createValidationClient({ createWorker: () => mockWorker });
    const result = await client.validate(DEMO_BROKEN_VAT_XML);
    expect(result.executedIn).toBe('worker');
    expect(result.report.ok).toBe(false);
    client.dispose();
    expect(terminated).toBe(true);

    // Worker throwing error -> graceful main-thread fallback
    const failingWorker = {
      onmessage: null as ((ev: MessageEvent<WorkerValidateResponse>) => void) | null,
      onerror: null as ((ev: Event) => void) | null,
      postMessage: () => {
        queueMicrotask(() => {
          failingWorker.onerror?.(new ErrorEvent('error'));
        });
      },
      terminate: () => {},
    } as unknown as Worker;

    const fallbackClient = createValidationClient({ createWorker: () => failingWorker });
    const fallbackResult = await fallbackClient.validate(DEMO_UBL_VALID_XML);
    expect(fallbackResult.executedIn).toBe('main-thread');
    expect(fallbackResult.report.ok).toBe(true);
    fallbackClient.dispose();
  });
});
