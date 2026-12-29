import { describe, expect, it } from 'vitest';
import { validateInvoiceXml } from '../../src/core';

const DIAGNOSTIC_FORMAT_REGEX = /^\[[A-Z0-9-]+\] — .+\. Expected: .+\. Fix: .+\.$/;

const VALID_UBL_INVOICE = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>DEMO-UBL-2026-001</cbc:ID>
  <cbc:IssueDate>2026-10-15</cbc:IssueDate>
  <cbc:DueDate>2026-11-14</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>PO-8812</cbc:BuyerReference>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyName><cbc:Name>Nordic Grid Consulting GmbH</cbc:Name></cac:PartyName>
      <cac:PostalAddress>
        <cbc:StreetName>Friedrichstrasse 114</cbc:StreetName>
        <cbc:CityName>Berlin</cbc:CityName>
        <cbc:PostalZone>10117</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>DE999999999</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>Nordic Grid Consulting GmbH</cbc:RegistrationName>
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>Alpine Logistics B.V.</cbc:RegistrationName>
      </cac:PartyLegalEntity>
      <cac:PostalAddress>
        <cbc:StreetName>Keizersgracht 200</cbc:StreetName>
        <cbc:CityName>Amsterdam</cbc:CityName>
        <cbc:PostalZone>1016DW</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>NL</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">209.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">1100.00</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">209.00</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>19</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">1100.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">1100.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">1309.00</cbc:TaxInclusiveAmount>
    <cbc:PrepaidAmount currencyID="EUR">309.00</cbc:PrepaidAmount>
    <cbc:PayableAmount currencyID="EUR">1000.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="HUR">10</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>Architecture Review</cbc:Name>
      <cac:ClassifiedTaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>19</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">100.00</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
  <cac:InvoiceLine>
    <cbc:ID>2</cbc:ID>
    <cbc:InvoicedQuantity unitCode="EA">2</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>Compliance Checklist Pack</cbc:Name>
      <cac:ClassifiedTaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>19</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">50.00</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
</Invoice>`;

const VALID_CII_INVOICE = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice
  xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>DEMO-CII-2026-042</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261018</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>Cloud Audit License</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement>
        <ram:NetPriceProductTradePrice><ram:ChargeAmount>250.00</ram:ChargeAmount></ram:NetPriceProductTradePrice>
      </ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery>
        <ram:BilledQuantity unitCode="EA">4</ram:BilledQuantity>
      </ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax>
          <ram:TypeCode>VAT</ram:TypeCode>
          <ram:CategoryCode>S</ram:CategoryCode>
          <ram:RateApplicablePercent>20</ram:RateApplicablePercent>
        </ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation>
          <ram:LineTotalAmount>1000.00</ram:LineTotalAmount>
        </ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty>
        <ram:Name>Atelier Numerique SAS</ram:Name>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>75008</ram:PostcodeCode>
          <ram:LineOne>12 Rue Royale</ram:LineOne>
          <ram:CityName>Paris</ram:CityName>
          <ram:CountryID>FR</ram:CountryID>
        </ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">FR12345678901</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Helvetia Retail AG</ram:Name>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>8001</ram:PostcodeCode>
          <ram:LineOne>Bahnhofstrasse 10</ram:LineOne>
          <ram:CityName>Zurich</ram:CityName>
          <ram:CountryID>CH</ram:CountryID>
        </ram:PostalTradeAddress>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery />
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>200.00</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:BasisAmount>1000.00</ram:BasisAmount>
        <ram:CategoryCode>S</ram:CategoryCode>
        <ram:RateApplicablePercent>20</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>1000.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>1000.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">200.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>1200.00</ram:GrandTotalAmount>
        <ram:DuePayableAmount>1200.00</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

describe('validateInvoiceXml (C2 EN 16931 rules & arithmetic)', () => {
  it('validates a compliant UBL 2.1 Invoice with zero failures or warnings', () => {
    const report = validateInvoiceXml(VALID_UBL_INVOICE);
    expect(report.ok).toBe(true);
    expect(report.summary.status).toBe('valid');
    expect(report.summary.failCount).toBe(0);
    expect(report.summary.warnCount).toBe(0);
    expect(report.invoice?.id).toBe('DEMO-UBL-2026-001');
    expect(report.invoice?.totals.payableAmount).toBe(1000);
    expect(report.invoice?.lines).toHaveLength(2);
    for (const d of report.diagnostics) {
      expect(d.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
    }
  });

  it('validates a compliant UN/CEFACT CII CrossIndustryInvoice', () => {
    const report = validateInvoiceXml(VALID_CII_INVOICE);
    expect(report.ok).toBe(true);
    expect(report.summary.status).toBe('valid');
    expect(report.invoice?.syntax).toBe('CII');
    expect(report.invoice?.issueDate).toBe('2026-10-18');
    expect(report.invoice?.seller.vatId).toBe('FR12345678901');
    expect(report.invoice?.totals.taxTotalAmount).toBe(200);
  });

  it('validates UBL 2.1 CreditNote lines and totals', () => {
    const creditNote = VALID_UBL_INVOICE.replaceAll(
      'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
      'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2',
    )
      .replace('<Invoice ', '<CreditNote ')
      .replace('</Invoice>', '</CreditNote>')
      .replace('<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>', '<cbc:CreditNoteTypeCode>381</cbc:CreditNoteTypeCode>')
      .replaceAll('<cac:InvoiceLine>', '<cac:CreditNoteLine>')
      .replaceAll('</cac:InvoiceLine>', '</cac:CreditNoteLine>')
      .replaceAll('<cbc:InvoicedQuantity', '<cbc:CreditedQuantity')
      .replaceAll('</cbc:InvoicedQuantity>', '</cbc:CreditedQuantity>');

    const report = validateInvoiceXml(creditNote);
    expect(report.ok).toBe(true);
    expect(report.format?.format).toBe('UBL_CREDIT_NOTE');
    expect(report.invoice?.documentKind).toBe('credit-note');
    expect(report.invoice?.lines).toHaveLength(2);
  });

  it('detects missing mandatory fields (ID, date, currency, seller, buyer, lines)', () => {
    const minimalBroken = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017</cbc:CustomizationID>
  <cbc:IssueDate>2026-02-30</cbc:IssueDate>
  <cbc:DocumentCurrencyCode>eu</cbc:DocumentCurrencyCode>
</Invoice>`;

    const report = validateInvoiceXml(minimalBroken);
    expect(report.ok).toBe(false);
    const ids = new Set(report.diagnostics.filter((d) => d.severity === 'fail').map((d) => d.id));
    expect(ids.has('BR-02')).toBe(true);
    expect(ids.has('BR-03')).toBe(true);
    expect(ids.has('BR-04')).toBe(true);
    expect(ids.has('BR-05')).toBe(true);
    expect(ids.has('BR-06')).toBe(true);
    expect(ids.has('BR-07')).toBe(true);
    expect(ids.has('BR-08')).toBe(true);
    expect(ids.has('BR-09')).toBe(true);
    expect(ids.has('BR-16')).toBe(true);
    expect(ids.has('BR-45')).toBe(true);

    for (const d of report.diagnostics) {
      expect(d.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
    }
  });

  it('detects line arithmetic mismatch, negative line price, and total / VAT rounding errors', () => {
    const brokenMath = VALID_UBL_INVOICE.replace(
      '<cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>',
      '<cbc:LineExtensionAmount currencyID="EUR">950.00</cbc:LineExtensionAmount>',
    )
      .replace(
        '<cbc:PriceAmount currencyID="EUR">50.00</cbc:PriceAmount>',
        '<cbc:PriceAmount currencyID="EUR">-50.00</cbc:PriceAmount>',
      )
      .replace(
        '<cbc:TaxAmount currencyID="EUR">209.00</cbc:TaxAmount>\n    <cac:TaxSubtotal>',
        '<cbc:TaxAmount currencyID="EUR">215.00</cbc:TaxAmount>\n    <cac:TaxSubtotal>',
      )
      .replace(
        '<cbc:TaxAmount currencyID="EUR">209.00</cbc:TaxAmount>\n      <cac:TaxCategory>',
        '<cbc:TaxAmount currencyID="EUR">215.00</cbc:TaxAmount>\n      <cac:TaxCategory>',
      )
      .replace(
        '<cbc:PayableAmount currencyID="EUR">1000.00</cbc:PayableAmount>',
        '<cbc:PayableAmount currencyID="EUR">999.00</cbc:PayableAmount>',
      );

    const report = validateInvoiceXml(brokenMath);
    expect(report.ok).toBe(false);
    const failIds = new Set(
      report.diagnostics.filter((d) => d.severity === 'fail').map((d) => d.id),
    );
    expect(failIds.has('CALC-LINE')).toBe(true);
    expect(failIds.has('BR-27')).toBe(true);
    expect(failIds.has('BR-CO-10')).toBe(true);
    expect(failIds.has('BR-S-09')).toBe(true);
    expect(failIds.has('BR-CO-16')).toBe(true);
  });

  it('catches exempt VAT missing reason and zero-rated VAT with non-zero tax', () => {
    const badExempt = VALID_UBL_INVOICE.replaceAll(
      '<cbc:ID>S</cbc:ID>\n        <cbc:Percent>19</cbc:Percent>',
      '<cbc:ID>E</cbc:ID>\n        <cbc:Percent>0</cbc:Percent>',
    );
    const report = validateInvoiceXml(badExempt);
    expect(report.ok).toBe(false);
    const failIds = report.diagnostics.filter((d) => d.severity === 'fail').map((d) => d.id);
    expect(failIds).toContain('BR-E-09');
    expect(failIds).toContain('BR-E-10');
  });
});
