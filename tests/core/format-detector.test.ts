import { describe, expect, it } from 'vitest';
import { detectInvoiceFormat, parseXml } from '../../src/core';

const DIAGNOSTIC_FORMAT_REGEX = /^\[[A-Z0-9-]+\] — .+\. Expected: .+\. Fix: .+\.$/;

describe('detectInvoiceFormat (C1 format detector)', () => {
  it('detects UBL 2.1 Invoice and EN 16931 profile', () => {
    const parsed = parseXml(`<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
</Invoice>`);

    expect(parsed.ok).toBe(true);
    const detection = detectInvoiceFormat(parsed.root!);
    expect(detection.supported).toBe(true);
    expect(detection.syntax).toBe('UBL');
    expect(detection.format).toBe('UBL_INVOICE');
    expect(detection.documentKind).toBe('invoice');
    expect(detection.typeCode).toBe('380');
    expect(detection.diagnostics.some((d) => d.severity === 'fail' || d.severity === 'warn')).toBe(
      false,
    );
  });

  it('detects UBL 2.1 CreditNote', () => {
    const parsed = parseXml(`<?xml version="1.0" encoding="UTF-8"?>
<CreditNote xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"
            xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017</cbc:CustomizationID>
  <cbc:CreditNoteTypeCode>381</cbc:CreditNoteTypeCode>
</CreditNote>`);

    expect(parsed.ok).toBe(true);
    const detection = detectInvoiceFormat(parsed.root!);
    expect(detection.supported).toBe(true);
    expect(detection.syntax).toBe('UBL');
    expect(detection.format).toBe('UBL_CREDIT_NOTE');
    expect(detection.documentKind).toBe('credit-note');
    expect(detection.typeCode).toBe('381');
  });

  it('detects UN/CEFACT CII CrossIndustryInvoice and distinguishes credit note typeCode 381', () => {
    const parsed = parseXml(`<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice
  xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:TypeCode>381</ram:TypeCode>
  </rsm:ExchangedDocument>
</rsm:CrossIndustryInvoice>`);

    expect(parsed.ok).toBe(true);
    const detection = detectInvoiceFormat(parsed.root!);
    expect(detection.supported).toBe(true);
    expect(detection.syntax).toBe('CII');
    expect(detection.format).toBe('CII');
    expect(detection.documentKind).toBe('credit-note');
    expect(detection.customizationId).toBe('urn:cen.eu:en16931:2017');
  });

  it('rejects unknown root elements with [FMT-001]', () => {
    const parsed = parseXml('<html xmlns="http://www.w3.org/1999/xhtml"><body/></html>');
    expect(parsed.ok).toBe(true);
    const detection = detectInvoiceFormat(parsed.root!);
    expect(detection.supported).toBe(false);
    expect(detection.diagnostics[0]?.id).toBe('FMT-001');
    expect(detection.diagnostics[0]?.severity).toBe('fail');
    expect(detection.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
  });

  it('rejects wrong root namespace on Invoice with [FMT-002]', () => {
    const parsed = parseXml('<Invoice xmlns="https://example.com/fake-invoice" />');
    expect(parsed.ok).toBe(true);
    const detection = detectInvoiceFormat(parsed.root!);
    expect(detection.supported).toBe(false);
    expect(detection.diagnostics[0]?.id).toBe('FMT-002');
    expect(detection.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
  });

  it('emits [PROF-001] warning when CustomizationID is missing or non-EN16931', () => {
    const parsed = parseXml(
      '<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" />',
    );
    expect(parsed.ok).toBe(true);
    const detection = detectInvoiceFormat(parsed.root!);
    expect(detection.supported).toBe(true);
    const profWarn = detection.diagnostics.find((d) => d.id === 'PROF-001');
    expect(profWarn?.severity).toBe('warn');
    expect(profWarn?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
  });
});
