import { describe, expect, it } from 'vitest';
import {
  buildHtmlDownloadPayload,
  buildJsonDownloadPayload,
  buildNormalizedSummaryObject,
  buildPrintableInvoiceHtml,
  buildXmlDownloadPayload,
  escapeHtml,
  sanitizeFilenameSegment,
  validateInvoiceXml,
} from '../../src/core';

const XSS_UBL_INVOICE = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017</cbc:CustomizationID>
  <cbc:ID>INV/&lt;script&gt;alert(1)&lt;/script&gt;</cbc:ID>
  <cbc:IssueDate>2026-10-15</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:Note><![CDATA[<img src=x onerror=alert('xss')>]]></cbc:Note>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>Seller &lt;script&gt;evil()&lt;/script&gt; GmbH</cbc:RegistrationName>
      </cac:PartyLegalEntity>
      <cac:PostalAddress>
        <cbc:StreetName>" onmouseover="alert(1)</cbc:StreetName>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>DE123456789</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>Buyer &amp; Co &lt;/title&gt;&lt;script&gt;pwn()&lt;/script&gt;</cbc:RegistrationName>
      </cac:PartyLegalEntity>
      <cac:PostalAddress>
        <cac:Country><cbc:IdentificationCode>FR</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">19.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">100.00</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">19.00</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>19</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">100.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">119.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">119.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="EA">1</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name><![CDATA[<svg onload=alert(1)>Consulting]]></cbc:Name>
      <cac:ClassifiedTaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>19</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">100.00</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
</Invoice>`;

describe('C3 client-side exporter', () => {
  it('escapes HTML entities and prevents XSS payloads in printable HTML export', () => {
    expect(escapeHtml(`<script>"'&\``)).toBe('&lt;script&gt;&quot;&#39;&amp;&#96;');

    const report = validateInvoiceXml(XSS_UBL_INVOICE);
    expect(report.ok).toBe(true);

    const html = buildPrintableInvoiceHtml(report);
    expect(html).toContain('Content-Security-Policy');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<svg onload=');
    expect(html).not.toContain('</title><script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(&#39;xss&#39;)&gt;');
    expect(html).toContain('&lt;svg onload=alert(1)&gt;Consulting');
  });

  it('builds valid normalized JSON summary and download payloads', () => {
    const report = validateInvoiceXml(XSS_UBL_INVOICE);
    const jsonSummary = buildNormalizedSummaryObject(report);
    expect(jsonSummary.validation.ok).toBe(true);
    expect(jsonSummary.invoice?.totals.payableAmount).toBe(119);
    expect(jsonSummary.invoice?.seller.vatId).toBe('DE123456789');

    const jsonPayload = buildJsonDownloadPayload(report);
    expect(jsonPayload.mimeType).toBe('application/json;charset=utf-8');
    expect(jsonPayload.filename).toMatch(/^openen16931-.+\.json$/);
    expect(() => JSON.parse(jsonPayload.content)).not.toThrow();

    const htmlPayload = buildHtmlDownloadPayload(report);
    expect(htmlPayload.mimeType).toBe('text/html;charset=utf-8');
    expect(htmlPayload.filename).toMatch(/^openen16931-.+\.html$/);

    const xmlPayload = buildXmlDownloadPayload(XSS_UBL_INVOICE, report);
    expect(xmlPayload.mimeType).toBe('application/xml;charset=utf-8');
    expect(xmlPayload.content).toBe(XSS_UBL_INVOICE);
    expect(xmlPayload.byteSize).toBeGreaterThan(0);
  });

  it('sanitizes filenames against path traversal and special characters', () => {
    expect(sanitizeFilenameSegment('../../etc/passwd')).toBe('etc-passwd');
    expect(sanitizeFilenameSegment('   ')).toBe('invoice');
    expect(sanitizeFilenameSegment('INV/2026:001*')).toBe('INV-2026-001');
  });
});
