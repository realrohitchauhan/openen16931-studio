import { describe, expect, it, vi } from 'vitest';
import {
  DEMO_SAMPLES,
  evaluateFileMemoryGuard,
  formatByteSize,
  getDemoSampleById,
  readFileWithRamGuard,
  validateInvoiceXml,
} from '../../src/core';

describe('C4 DEMO samples & RAM guard', () => {
  it('validates all 3 DEMO samples with expected pass/fail outcomes', () => {
    expect(DEMO_SAMPLES).toHaveLength(3);

    const ubl = getDemoSampleById('demo-ubl-valid');
    const ublReport = validateInvoiceXml(ubl.xml);
    expect(ublReport.ok).toBe(true);
    expect(ublReport.summary.status).toBe('valid');
    expect(ublReport.format?.format).toBe('UBL_INVOICE');

    const cii = getDemoSampleById('demo-cii-valid');
    const ciiReport = validateInvoiceXml(cii.xml);
    expect(ciiReport.ok).toBe(true);
    expect(ciiReport.summary.status).toBe('valid');
    expect(ciiReport.format?.format).toBe('CII');

    const broken = getDemoSampleById('demo-broken-vat');
    const brokenReport = validateInvoiceXml(broken.xml);
    expect(brokenReport.ok).toBe(false);
    expect(brokenReport.summary.status).toBe('invalid');
    const failIds = new Set(
      brokenReport.diagnostics.filter((d) => d.severity === 'fail').map((d) => d.id),
    );
    expect(failIds.has('BR-09')).toBe(true);
    expect(failIds.has('CALC-LINE')).toBe(true);
    expect(failIds.has('BR-S-09')).toBe(true);
    expect(failIds.has('BR-CO-16')).toBe(true);
  });

  it('evaluates allow, warn, and hard-block thresholds cleanly before reading huge files', async () => {
    expect(formatByteSize(512)).toBe('512 B');
    expect(formatByteSize(2048)).toBe('2.0 KB');
    expect(formatByteSize(3 * 1024 * 1024)).toBe('3.00 MB');

    expect(evaluateFileMemoryGuard(50_000).action).toBe('allow');
    expect(evaluateFileMemoryGuard(3 * 1024 * 1024).action).toBe('warn');
    expect(evaluateFileMemoryGuard(20 * 1024 * 1024).action).toBe('block');

    const readSpy = vi.fn(async () => '<Invoice />');
    const bigFile = { size: 20 * 1024 * 1024, text: readSpy };
    const blocked = await readFileWithRamGuard(bigFile);
    expect(blocked.status).toBe('blocked');
    expect(readSpy).not.toHaveBeenCalled();

    const warnedFile = { size: 3 * 1024 * 1024, text: readSpy };
    const confirm = await readFileWithRamGuard(warnedFile);
    expect(confirm.status).toBe('confirm-needed');
    expect(readSpy).not.toHaveBeenCalled();

    const allowed = await readFileWithRamGuard(warnedFile, { allowWarned: true });
    expect(allowed.status).toBe('loaded');
    expect(readSpy).toHaveBeenCalledTimes(1);
  });
});
