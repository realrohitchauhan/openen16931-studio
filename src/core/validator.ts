import { createDiagnostic, type Diagnostic } from './diagnostics';
import type { NormalizedInvoice, SourceSpan } from './invoice-model';

const KNOWN_CURRENCIES = new Set([
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'SEK',
  'NOK',
  'DKK',
  'PLN',
  'CZK',
  'HUF',
  'RON',
  'BGN',
  'HRK',
  'ISK',
  'TRY',
  'JPY',
  'CAD',
  'AUD',
  'NZD',
  'CNY',
  'HKD',
  'SGD',
  'INR',
  'KRW',
  'MXN',
  'BRL',
  'ZAR',
  'AED',
  'SAR',
  'ILS',
]);

const KNOWN_TYPE_CODES = new Set([
  '80',
  '81',
  '82',
  '83',
  '84',
  '102',
  '130',
  '202',
  '203',
  '204',
  '211',
  '261',
  '262',
  '295',
  '308',
  '325',
  '326',
  '380',
  '381',
  '383',
  '384',
  '385',
  '386',
  '387',
  '388',
  '389',
  '390',
  '393',
  '394',
  '395',
  '396',
  '420',
  '456',
  '457',
  '458',
  '527',
  '575',
  '623',
  '633',
  '751',
  '780',
  '935',
]);

const VALID_VAT_CATEGORIES = new Set(['S', 'Z', 'E', 'AE', 'K', 'G', 'O', 'L', 'M']);
const ZERO_RATE_CATEGORIES = new Set(['Z', 'E', 'AE', 'K', 'G', 'O']);
const EXEMPTION_REASON_REQUIRED_CATEGORIES = new Set(['E', 'AE', 'K', 'G', 'O']);

export function round2(value: number): number {
  if (Math.abs(value) < 1e-12) {
    return 0;
  }
  return Math.sign(value) * (Math.round((Math.abs(value) + 1e-9) * 100) / 100);
}

function fmt2(value: number): string {
  const rounded = round2(value);
  return Object.is(rounded, -0) ? '0.00' : rounded.toFixed(2);
}

function isValidCalendarDate(isoDate: string | null): boolean {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return false;
  }
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function locOf(span?: SourceSpan) {
  return span
    ? {
        line: span.line,
        column: span.column,
        ...(span.xpath ? { xpath: span.xpath } : {}),
      }
    : undefined;
}

export function validateNormalizedInvoice(invoice: NormalizedInvoice): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  // BR-02: Invoice number (BT-1)
  if (!invoice.id) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-02',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: 'Missing mandatory invoice identifier (BT-1)',
        expected: 'A non-empty Invoice/CreditNote ID (BT-1)',
        fix:
          invoice.syntax === 'UBL'
            ? 'Add a non-empty <cbc:ID> element under the root document'
            : 'Add a non-empty <ram:ID> element inside <rsm:ExchangedDocument>',
        location: locOf(invoice.idLocation),
      }),
    );
  } else {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-02',
        severity: 'pass',
        category: 'business-rule',
        whatFailed: `Invoice identifier BT-1 present (${invoice.id})`,
        expected: 'Non-empty invoice identifier BT-1',
        fix: 'None required',
        location: locOf(invoice.idLocation),
      }),
    );
  }

  // BR-03: Issue date (BT-2)
  const ciiBadFmt =
    invoice.syntax === 'CII' &&
    invoice.issueDateRaw !== null &&
    invoice.issueDateFormat !== null &&
    invoice.issueDateFormat !== '102';

  if (!invoice.issueDateRaw) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-03',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: 'Missing mandatory invoice issue date (BT-2)',
        expected:
          invoice.syntax === 'UBL'
            ? 'Valid ISO date YYYY-MM-DD in <cbc:IssueDate>'
            : 'Valid CII date YYYYMMDD (format="102") in <ram:IssueDateTime>',
        fix: 'Provide a valid invoice issue date (BT-2)',
        location: locOf(invoice.issueDateLocation),
      }),
    );
  } else if (ciiBadFmt || !isValidCalendarDate(invoice.issueDate)) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-03',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: `Invalid invoice issue date "${invoice.issueDateRaw}"${ciiBadFmt ? ` (format="${invoice.issueDateFormat}")` : ''}`,
        expected:
          invoice.syntax === 'UBL'
            ? 'Calendar date in YYYY-MM-DD format'
            : 'Calendar date in YYYYMMDD format with format="102"',
        fix: 'Correct BT-2 issue date to a valid calendar date',
        location: locOf(invoice.issueDateLocation),
      }),
    );
  } else {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-03',
        severity: 'pass',
        category: 'business-rule',
        whatFailed: `Invoice issue date BT-2 is valid (${invoice.issueDate})`,
        expected: 'Valid calendar issue date',
        fix: 'None required',
        location: locOf(invoice.issueDateLocation),
      }),
    );
  }

  if (invoice.dueDateRaw && !isValidCalendarDate(invoice.dueDate)) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-09-DATE',
        severity: 'warn',
        category: 'business-rule',
        whatFailed: `Payment due date "${invoice.dueDateRaw}" is not a valid calendar date`,
        expected:
          invoice.syntax === 'UBL'
            ? 'Valid YYYY-MM-DD date in <cbc:DueDate>'
            : 'Valid YYYYMMDD date (format="102") in DueDateDateTime',
        fix: 'Fix the payment due date (BT-9) to a valid calendar date',
        location: locOf(invoice.dueDateLocation),
      }),
    );
  }

  // BR-04: Invoice type code (BT-3)
  if (!invoice.typeCode) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-04',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: 'Missing mandatory invoice type code (BT-3)',
        expected: 'UNTDID 1001 invoice type code such as 380 (Invoice) or 381 (Credit note)',
        fix:
          invoice.syntax === 'UBL'
            ? 'Add <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode> (or CreditNoteTypeCode 381)'
            : 'Add <ram:TypeCode>380</ram:TypeCode> inside <rsm:ExchangedDocument>',
        location: locOf(invoice.typeCodeLocation),
      }),
    );
  } else if (!KNOWN_TYPE_CODES.has(invoice.typeCode)) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-04',
        severity: 'warn',
        category: 'business-rule',
        whatFailed: `Unrecognized invoice type code "${invoice.typeCode}" (BT-3)`,
        expected: 'Standard UNTDID 1001 code (e.g. 380, 381, 384, 389)',
        fix: 'Verify BT-3 against EN 16931 UNTDID 1001 code list',
        location: locOf(invoice.typeCodeLocation),
      }),
    );
  } else {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-04',
        severity: 'pass',
        category: 'business-rule',
        whatFailed: `Invoice type code BT-3 valid (${invoice.typeCode})`,
        expected: 'Valid UNTDID 1001 invoice type code',
        fix: 'None required',
        location: locOf(invoice.typeCodeLocation),
      }),
    );
  }

  // BR-05 & currency consistency
  const cur = invoice.currencyCode;
  if (!cur) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-05',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: 'Missing mandatory invoice currency code (BT-5)',
        expected: '3-letter ISO 4217 uppercase currency code (e.g. EUR, USD, GBP)',
        fix:
          invoice.syntax === 'UBL'
            ? 'Set <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>'
            : 'Set <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>',
        location: locOf(invoice.currencyLocation),
      }),
    );
  } else if (!/^[A-Z]{3}$/.test(cur)) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-05',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: `Malformed invoice currency code "${cur}" (BT-5)`,
        expected: 'Exactly 3 uppercase ASCII letters per ISO 4217 (e.g. EUR)',
        fix: 'Use a valid 3-letter uppercase ISO 4217 currency code',
        location: locOf(invoice.currencyLocation),
      }),
    );
  } else {
    if (!KNOWN_CURRENCIES.has(cur)) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CL-04',
          severity: 'warn',
          category: 'business-rule',
          whatFailed: `Currency code "${cur}" is not in the standard ISO 4217 verification subset`,
          expected: 'Active ISO 4217 currency code',
          fix: 'Double-check BT-5 currency code spelling',
          location: locOf(invoice.currencyLocation),
        }),
      );
    }
    diagnostics.push(
      createDiagnostic({
        id: 'BR-05',
        severity: 'pass',
        category: 'business-rule',
        whatFailed: `Invoice currency code BT-5 valid (${cur})`,
        expected: 'Valid ISO 4217 currency code',
        fix: 'None required',
        location: locOf(invoice.currencyLocation),
      }),
    );

    const mismatchedAttr = invoice.totals.currencyIds.find((c) => c !== cur);
    if (mismatchedAttr) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CL-04',
          severity: 'fail',
          category: 'business-rule',
          whatFailed: `Monetary total currencyID "${mismatchedAttr}" does not match document currency "${cur}"`,
          expected: `All monetary totals to carry currencyID="${cur}"`,
          fix: `Align monetary currencyID attributes with BT-5 (${cur})`,
          location: locOf(invoice.totals.location),
        }),
      );
    }
  }

  // BR-06 & BR-08: Seller name & postal country code
  if (!invoice.seller.name) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-06',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: 'Missing mandatory Seller name (BT-27)',
        expected: 'Non-empty Seller legal or trading name (BT-27)',
        fix: 'Add Seller name in AccountingSupplierParty (UBL) or SellerTradeParty (CII)',
        location: locOf(invoice.seller.location),
      }),
    );
  } else {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-06',
        severity: 'pass',
        category: 'business-rule',
        whatFailed: `Seller name BT-27 present (${invoice.seller.name})`,
        expected: 'Non-empty Seller name',
        fix: 'None required',
        location: locOf(invoice.seller.location),
      }),
    );
  }

  if (
    !invoice.seller.address.countryCode ||
    !/^[A-Z]{2}$/.test(invoice.seller.address.countryCode)
  ) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-08',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: invoice.seller.address.countryCode
          ? `Invalid Seller country code "${invoice.seller.address.countryCode}" (BT-40)`
          : 'Missing mandatory Seller postal address country code (BT-40)',
        expected: '2-letter ISO 3166-1 alpha-2 country code (e.g. DE, FR, NL)',
        fix: 'Set Seller country code (BT-40) to a 2-letter uppercase ISO country code',
        location: locOf(invoice.seller.address.location ?? invoice.seller.location),
      }),
    );
  } else {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-08',
        severity: 'pass',
        category: 'business-rule',
        whatFailed: `Seller country code BT-40 valid (${invoice.seller.address.countryCode})`,
        expected: 'Valid ISO 3166-1 alpha-2 country code',
        fix: 'None required',
        location: locOf(invoice.seller.address.location ?? invoice.seller.location),
      }),
    );
  }

  // BR-07 & BR-09: Buyer name & postal country code
  if (!invoice.buyer.name) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-07',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: 'Missing mandatory Buyer name (BT-44)',
        expected: 'Non-empty Buyer legal or trading name (BT-44)',
        fix: 'Add Buyer name in AccountingCustomerParty (UBL) or BuyerTradeParty (CII)',
        location: locOf(invoice.buyer.location),
      }),
    );
  } else {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-07',
        severity: 'pass',
        category: 'business-rule',
        whatFailed: `Buyer name BT-44 present (${invoice.buyer.name})`,
        expected: 'Non-empty Buyer name',
        fix: 'None required',
        location: locOf(invoice.buyer.location),
      }),
    );
  }

  if (
    !invoice.buyer.address.countryCode ||
    !/^[A-Z]{2}$/.test(invoice.buyer.address.countryCode)
  ) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-09',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: invoice.buyer.address.countryCode
          ? `Invalid Buyer country code "${invoice.buyer.address.countryCode}" (BT-55)`
          : 'Missing mandatory Buyer postal address country code (BT-55)',
        expected: '2-letter ISO 3166-1 alpha-2 country code (e.g. DE, FR, NL)',
        fix: 'Set Buyer country code (BT-55) to a 2-letter uppercase ISO country code',
        location: locOf(invoice.buyer.address.location ?? invoice.buyer.location),
      }),
    );
  } else {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-09',
        severity: 'pass',
        category: 'business-rule',
        whatFailed: `Buyer country code BT-55 valid (${invoice.buyer.address.countryCode})`,
        expected: 'Valid ISO 3166-1 alpha-2 country code',
        fix: 'None required',
        location: locOf(invoice.buyer.address.location ?? invoice.buyer.location),
      }),
    );
  }

  // BR-16 & Line Item Rules
  if (invoice.lines.length === 0) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-16',
        severity: 'fail',
        category: 'business-rule',
        whatFailed: 'Invoice contains zero invoice lines (BG-25)',
        expected: 'At least one InvoiceLine (UBL) or IncludedSupplyChainTradeLineItem (CII)',
        fix: 'Add at least one line item with ID, item name, quantity, net price, and line net amount',
      }),
    );
  } else {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-16',
        severity: 'pass',
        category: 'business-rule',
        whatFailed: `Invoice has ${invoice.lines.length} line item(s)`,
        expected: 'At least 1 invoice line item',
        fix: 'None required',
        location: locOf(invoice.lines[0]?.location),
      }),
    );
  }

  let computedLinesSum = 0;
  let allLinesValidNumeric = true;
  let allLineCalcsPass = true;

  invoice.lines.forEach((line, idx) => {
    const lineLabel = line.id ? `#${line.id}` : `row ${idx + 1}`;
    const lineLoc = locOf(line.location);

    if (!line.id) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-21',
          severity: 'fail',
          category: 'business-rule',
          whatFailed: `Invoice line ${lineLabel} is missing Line ID (BT-126)`,
          expected: 'Non-empty BT-126 line identifier on every invoice line',
          fix: `Add an ID element to invoice line ${idx + 1}`,
          location: lineLoc,
        }),
      );
    }

    if (!line.name) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-25',
          severity: 'fail',
          category: 'business-rule',
          whatFailed: `Invoice line ${lineLabel} is missing Item Name (BT-153)`,
          expected: 'Non-empty BT-153 item name on every invoice line',
          fix: `Add an item name to invoice line ${lineLabel}`,
          location: lineLoc,
        }),
      );
    }

    if (line.quantity === null) {
      allLinesValidNumeric = false;
      diagnostics.push(
        createDiagnostic({
          id: 'BR-22',
          severity: 'fail',
          category: 'business-rule',
          whatFailed: `Invoice line ${lineLabel} has missing or non-numeric quantity (${line.rawQuantity ?? 'empty'})`,
          expected: 'Valid numeric InvoicedQuantity / BilledQuantity (BT-129)',
          fix: `Provide a decimal quantity without currency symbols on line ${lineLabel}`,
          location: lineLoc,
        }),
      );
    }

    if (!line.unitCode) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-23',
          severity: 'fail',
          category: 'business-rule',
          whatFailed: `Invoice line ${lineLabel} is missing unit of measure code (BT-130)`,
          expected: 'Valid UN/ECE Rec 20 unitCode attribute (e.g. EA, HUR, C62)',
          fix: `Add unitCode="EA" (or appropriate unit code) on line ${lineLabel} quantity`,
          location: lineLoc,
        }),
      );
    }

    if (line.netPrice === null) {
      allLinesValidNumeric = false;
      diagnostics.push(
        createDiagnostic({
          id: 'BR-26',
          severity: 'fail',
          category: 'business-rule',
          whatFailed: `Invoice line ${lineLabel} has missing or non-numeric item net price (${line.rawNetPrice ?? 'empty'})`,
          expected: 'Valid non-negative decimal price (BT-146)',
          fix: `Provide a numeric item net price on line ${lineLabel}`,
          location: lineLoc,
        }),
      );
    } else if (line.netPrice < 0) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-27',
          severity: 'fail',
          category: 'business-rule',
          whatFailed: `Invoice line ${lineLabel} has negative item net price (${line.netPrice})`,
          expected: 'Item net price BT-146 >= 0 (use negative quantity for credit/return lines)',
          fix: `Make item net price non-negative on line ${lineLabel}`,
          location: lineLoc,
        }),
      );
    }

    if (line.lineNetAmount === null) {
      allLinesValidNumeric = false;
      diagnostics.push(
        createDiagnostic({
          id: 'BR-24',
          severity: 'fail',
          category: 'business-rule',
          whatFailed: `Invoice line ${lineLabel} has missing or non-numeric line net amount (${line.rawLineNetAmount ?? 'empty'})`,
          expected: 'Valid decimal BT-131 line net amount',
          fix: `Provide numeric LineExtensionAmount / LineTotalAmount on line ${lineLabel}`,
          location: lineLoc,
        }),
      );
    } else {
      computedLinesSum += line.lineNetAmount;
    }

    if (!line.vatCategoryCode || !VALID_VAT_CATEGORIES.has(line.vatCategoryCode)) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-04',
          severity: 'fail',
          category: 'vat',
          whatFailed: `Invoice line ${lineLabel} has missing or invalid VAT category code "${line.vatCategoryCode ?? ''}" (BT-151)`,
          expected: 'One of EN 16931 VAT category codes: S, Z, E, AE, K, G, O, L, M',
          fix: `Set line ${lineLabel} VAT category code (BT-151) to S (standard) or another valid UNTDID 5305 code`,
          location: lineLoc,
        }),
      );
    }

    if (line.priceBaseQuantity !== null && line.priceBaseQuantity <= 0) {
      allLineCalcsPass = false;
      diagnostics.push(
        createDiagnostic({
          id: 'BR-PRICE-BASE',
          severity: 'fail',
          category: 'business-rule',
          whatFailed: `Invoice line ${lineLabel} has non-positive price base quantity (${line.priceBaseQuantity})`,
          expected: 'Positive BaseQuantity (BT-149) > 0',
          fix: `Set BaseQuantity on line ${lineLabel} to a positive number such as 1`,
          location: lineLoc,
        }),
      );
    }

    // Line net arithmetic check: qty * (price / baseQty) - lineAllowances + lineCharges
    if (
      line.quantity !== null &&
      line.netPrice !== null &&
      line.lineNetAmount !== null
    ) {
      const baseQty =
        line.priceBaseQuantity !== null && line.priceBaseQuantity > 0
          ? line.priceBaseQuantity
          : 1;
      const lineAllowanceSum = line.allowances.reduce((sum, a) => sum + (a.amount ?? 0), 0);
      const lineChargeSum = line.charges.reduce((sum, c) => sum + (c.amount ?? 0), 0);
      const expectedLineNet = round2(
        line.quantity * (line.netPrice / baseQty) - lineAllowanceSum + lineChargeSum,
      );
      if (Math.abs(line.lineNetAmount - expectedLineNet) > 0.01) {
        allLineCalcsPass = false;
        diagnostics.push(
          createDiagnostic({
            id: 'CALC-LINE',
            severity: 'fail',
            category: 'arithmetic',
            whatFailed: `Line ${lineLabel} net amount is ${fmt2(line.lineNetAmount)} but quantity * net price (- allowances + charges) equals ${fmt2(expectedLineNet)}`,
            expected: `Line net amount BT-131 = ${fmt2(expectedLineNet)} (within 0.01 rounding tolerance)`,
            fix: `Update line ${lineLabel} net amount to ${fmt2(expectedLineNet)} or adjust quantity/unit price`,
            location: lineLoc,
          }),
        );
      }
    }
  });

  if (invoice.lines.length > 0 && allLinesValidNumeric && allLineCalcsPass) {
    diagnostics.push(
      createDiagnostic({
        id: 'CALC-LINE',
        severity: 'pass',
        category: 'arithmetic',
        whatFailed: `All ${invoice.lines.length} invoice line net amounts match quantity * net price`,
        expected: 'Line net amounts consistent within 0.01',
        fix: 'None required',
      }),
    );
  }

  // Mandatory document totals (BR-12, BR-13, BR-14, BR-15)
  const totals = invoice.totals;
  const totalsLoc = locOf(totals.location);

  if (totals.lineExtensionAmount === null) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-12',
        severity: 'fail',
        category: 'arithmetic',
        whatFailed: 'Missing or non-numeric sum of invoice line net amounts (BT-106)',
        expected: 'Valid decimal value for BT-106 (LineExtensionAmount / LineTotalAmount)',
        fix: 'Provide BT-106 equal to the sum of all invoice line net amounts',
        location: totalsLoc,
      }),
    );
  }

  if (totals.taxExclusiveAmount === null) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-13',
        severity: 'fail',
        category: 'arithmetic',
        whatFailed: 'Missing or non-numeric invoice total without VAT (BT-109)',
        expected: 'Valid decimal value for BT-109 (TaxExclusiveAmount / TaxBasisTotalAmount)',
        fix: 'Provide BT-109 equal to BT-106 - BT-107 + BT-108',
        location: totalsLoc,
      }),
    );
  }

  if (totals.taxInclusiveAmount === null) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-14',
        severity: 'fail',
        category: 'arithmetic',
        whatFailed: 'Missing or non-numeric invoice total with VAT (BT-112)',
        expected: 'Valid decimal value for BT-112 (TaxInclusiveAmount / GrandTotalAmount)',
        fix: 'Provide BT-112 equal to BT-109 + BT-110',
        location: totalsLoc,
      }),
    );
  }

  if (totals.payableAmount === null) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-15',
        severity: 'fail',
        category: 'arithmetic',
        whatFailed: 'Missing or non-numeric amount due for payment (BT-115)',
        expected: 'Valid decimal value for BT-115 (PayableAmount / DuePayableAmount)',
        fix: 'Provide BT-115 equal to BT-112 - BT-113 + BT-114',
        location: totalsLoc,
      }),
    );
  }

  // BR-CO-10: BT-106 == sum(lineNetAmount)
  if (totals.lineExtensionAmount !== null && invoice.lines.length > 0 && allLinesValidNumeric) {
    const expectedLineSum = round2(computedLinesSum);
    if (Math.abs(totals.lineExtensionAmount - expectedLineSum) > 0.01) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-10',
          severity: 'fail',
          category: 'arithmetic',
          whatFailed: `Sum of line net amounts BT-106 is ${fmt2(totals.lineExtensionAmount)} while lines sum to ${fmt2(expectedLineSum)}`,
          expected: `BT-106 = ${fmt2(expectedLineSum)}`,
          fix: `Set LineExtensionAmount / LineTotalAmount to ${fmt2(expectedLineSum)}`,
          location: totalsLoc,
        }),
      );
    } else {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-10',
          severity: 'pass',
          category: 'arithmetic',
          whatFailed: `Line extension total BT-106 matches sum of lines (${fmt2(expectedLineSum)})`,
          expected: `BT-106 = ${fmt2(expectedLineSum)}`,
          fix: 'None required',
          location: totalsLoc,
        }),
      );
    }
  }

  // BR-CO-11 & BR-CO-12: document-level allowances & charges sums
  const headerAllowances = invoice.allowancesCharges.filter((ac) => !ac.isCharge);
  const headerCharges = invoice.allowancesCharges.filter((ac) => ac.isCharge);
  const computedAllowancesSum = round2(
    headerAllowances.reduce((acc, ac) => acc + (ac.amount ?? 0), 0),
  );
  const computedChargesSum = round2(
    headerCharges.reduce((acc, ac) => acc + (ac.amount ?? 0), 0),
  );
  const declaredAllowanceTotal = totals.allowanceTotalAmount ?? 0;
  const declaredChargeTotal = totals.chargeTotalAmount ?? 0;

  if (
    headerAllowances.length > 0 &&
    Math.abs(declaredAllowanceTotal - computedAllowancesSum) > 0.01
  ) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-CO-11',
        severity: 'fail',
        category: 'arithmetic',
        whatFailed: `Document allowance total BT-107 (${fmt2(declaredAllowanceTotal)}) does not match sum of BG-20 allowances (${fmt2(computedAllowancesSum)})`,
        expected: `BT-107 = ${fmt2(computedAllowancesSum)}`,
        fix: `Set AllowanceTotalAmount to ${fmt2(computedAllowancesSum)}`,
        location: totalsLoc,
      }),
    );
  }

  if (headerCharges.length > 0 && Math.abs(declaredChargeTotal - computedChargesSum) > 0.01) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-CO-12',
        severity: 'fail',
        category: 'arithmetic',
        whatFailed: `Document charge total BT-108 (${fmt2(declaredChargeTotal)}) does not match sum of BG-21 charges (${fmt2(computedChargesSum)})`,
        expected: `BT-108 = ${fmt2(computedChargesSum)}`,
        fix: `Set ChargeTotalAmount to ${fmt2(computedChargesSum)}`,
        location: totalsLoc,
      }),
    );
  }

  // BR-CO-13: BT-109 == BT-106 - BT-107 + BT-108
  if (totals.lineExtensionAmount !== null && totals.taxExclusiveAmount !== null) {
    const expectedTaxExcl = round2(
      totals.lineExtensionAmount - declaredAllowanceTotal + declaredChargeTotal,
    );
    if (Math.abs(totals.taxExclusiveAmount - expectedTaxExcl) > 0.01) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-13',
          severity: 'fail',
          category: 'arithmetic',
          whatFailed: `Tax exclusive amount BT-109 is ${fmt2(totals.taxExclusiveAmount)} instead of BT-106 - BT-107 + BT-108 (${fmt2(expectedTaxExcl)})`,
          expected: `BT-109 = ${fmt2(expectedTaxExcl)}`,
          fix: `Set TaxExclusiveAmount / TaxBasisTotalAmount to ${fmt2(expectedTaxExcl)}`,
          location: totalsLoc,
        }),
      );
    } else {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-13',
          severity: 'pass',
          category: 'arithmetic',
          whatFailed: `Tax exclusive total BT-109 verified (${fmt2(expectedTaxExcl)})`,
          expected: `BT-109 = ${fmt2(expectedTaxExcl)}`,
          fix: 'None required',
          location: totalsLoc,
        }),
      );
    }
  }

  // BG-23 VAT breakdown rules
  if (invoice.vatBreakdown.length === 0) {
    diagnostics.push(
      createDiagnostic({
        id: 'BR-45',
        severity: 'fail',
        category: 'vat',
        whatFailed: 'Missing mandatory VAT breakdown group (BG-23)',
        expected: 'At least one TaxSubtotal (UBL) or header ApplicableTradeTax (CII)',
        fix: 'Add at least one VAT breakdown entry with category code, rate, taxable amount, and tax amount',
        location: totalsLoc,
      }),
    );
  } else {
    let vatTaxableSum = 0;
    let vatTaxSum = 0;
    let hasStandardVat = false;
    let allVatEntriesValid = true;

    invoice.vatBreakdown.forEach((vb, idx) => {
      const vbLoc = locOf(vb.location);
      const label = vb.categoryCode ? `category "${vb.categoryCode}"` : `entry #${idx + 1}`;

      if (!vb.categoryCode || !VALID_VAT_CATEGORIES.has(vb.categoryCode)) {
        allVatEntriesValid = false;
        diagnostics.push(
          createDiagnostic({
            id: 'BR-47',
            severity: 'fail',
            category: 'vat',
            whatFailed: `VAT breakdown ${label} has invalid or missing VAT category code (BT-118)`,
            expected: 'Valid UNTDID 5305 VAT category code (S, Z, E, AE, K, G, O, L, M)',
            fix: 'Set VAT category code BT-118 to a valid code such as S or Z',
            location: vbLoc,
          }),
        );
      }

      if (vb.taxableAmount === null || vb.taxAmount === null) {
        allVatEntriesValid = false;
        diagnostics.push(
          createDiagnostic({
            id: 'BR-46',
            severity: 'fail',
            category: 'vat',
            whatFailed: `VAT breakdown ${label} is missing numeric taxable or tax amount`,
            expected: 'Numeric BT-116 taxable amount and BT-117 tax amount',
            fix: 'Provide decimal values for TaxableAmount and TaxAmount in VAT breakdown',
            location: vbLoc,
          }),
        );
        return;
      }

      vatTaxableSum += vb.taxableAmount;
      vatTaxSum += vb.taxAmount;

      if (vb.categoryCode === 'S') {
        hasStandardVat = true;
        if (vb.rate === null || vb.rate <= 0) {
          allVatEntriesValid = false;
          diagnostics.push(
            createDiagnostic({
              id: 'BR-S-05',
              severity: 'fail',
              category: 'vat',
              whatFailed: `Standard-rated VAT (S) has missing or non-positive rate (${vb.rawRate ?? 'empty'})`,
              expected: 'VAT rate BT-119 > 0 for VAT category "S"',
              fix: 'Specify the standard VAT percentage (e.g. 19 or 21) or use category Z/E for 0%',
              location: vbLoc,
            }),
          );
        } else {
          const expectedTax = round2((vb.taxableAmount * vb.rate) / 100);
          if (Math.abs(vb.taxAmount - expectedTax) > 0.01) {
            allVatEntriesValid = false;
            diagnostics.push(
              createDiagnostic({
                id: 'BR-S-09',
                severity: 'fail',
                category: 'vat',
                whatFailed: `VAT amount for category S (${vb.rate}%) is ${fmt2(vb.taxAmount)} while ${fmt2(vb.taxableAmount)} * ${vb.rate}% rounds to ${fmt2(expectedTax)}`,
                expected: `BT-117 VAT amount = ${fmt2(expectedTax)} (within 0.01 rounding tolerance)`,
                fix: `Set VAT category S TaxAmount / CalculatedAmount to ${fmt2(expectedTax)}`,
                location: vbLoc,
              }),
            );
          }
        }
      } else if (vb.categoryCode && ZERO_RATE_CATEGORIES.has(vb.categoryCode)) {
        const rate = vb.rate ?? 0;
        if (rate !== 0) {
          allVatEntriesValid = false;
          diagnostics.push(
            createDiagnostic({
              id: `BR-${vb.categoryCode}-05`,
              severity: 'fail',
              category: 'vat',
              whatFailed: `VAT category ${vb.categoryCode} has non-zero rate (${rate}%)`,
              expected: `VAT rate = 0% for category ${vb.categoryCode}`,
              fix: `Set VAT rate to 0 for category ${vb.categoryCode}, or switch category to S`,
              location: vbLoc,
            }),
          );
        }
        if (Math.abs(vb.taxAmount) > 0.01) {
          allVatEntriesValid = false;
          diagnostics.push(
            createDiagnostic({
              id: `BR-${vb.categoryCode}-09`,
              severity: 'fail',
              category: 'vat',
              whatFailed: `VAT category ${vb.categoryCode} has non-zero VAT amount (${fmt2(vb.taxAmount)})`,
              expected: `VAT amount = 0.00 for category ${vb.categoryCode}`,
              fix: `Set VAT amount BT-117 to 0.00 for category ${vb.categoryCode}`,
              location: vbLoc,
            }),
          );
        }
        if (
          EXEMPTION_REASON_REQUIRED_CATEGORIES.has(vb.categoryCode) &&
          !vb.exemptionReason &&
          !vb.exemptionReasonCode
        ) {
          diagnostics.push(
            createDiagnostic({
              id: `BR-${vb.categoryCode}-10`,
              severity: 'fail',
              category: 'vat',
              whatFailed: `VAT category ${vb.categoryCode} is missing exemption reason text (BT-120) or code (BT-121)`,
              expected: `Exemption reason or code on VAT category ${vb.categoryCode}`,
              fix: `Add TaxExemptionReason / ExemptionReason or code for category ${vb.categoryCode}`,
              location: vbLoc,
            }),
          );
        }
      }
    });

    // BR-S-02: Seller VAT ID or Tax Reg when S VAT is charged
    if (hasStandardVat && !invoice.seller.vatId && !invoice.seller.taxRegistrationId) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-S-02',
          severity: 'fail',
          category: 'vat',
          whatFailed: 'Invoice includes standard-rated VAT (S) without Seller VAT identifier (BT-31) or tax registration (BT-32)',
          expected: 'Seller VAT ID (BT-31) or tax registration ID (BT-32)',
          fix: 'Add Seller VAT identifier with schemeID="VAT" (UBL) or schemeID="VA" (CII)',
          location: locOf(invoice.seller.location),
        }),
      );
    }

    if (allVatEntriesValid) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-17',
          severity: 'pass',
          category: 'vat',
          whatFailed: `All ${invoice.vatBreakdown.length} VAT breakdown rate/tax calculation(s) verified`,
          expected: 'VAT amounts match taxable base * VAT rate within 0.01',
          fix: 'None required',
        }),
      );
    }

    // Sum of BG-23 taxable amounts vs BT-109
    const taxableTolerance = 0.01 * Math.max(1, invoice.vatBreakdown.length);
    if (totals.taxExclusiveAmount !== null) {
      const roundedTaxableSum = round2(vatTaxableSum);
      if (Math.abs(totals.taxExclusiveAmount - roundedTaxableSum) > taxableTolerance) {
        diagnostics.push(
          createDiagnostic({
            id: 'BR-CO-14-BASE',
            severity: 'fail',
            category: 'vat',
            whatFailed: `Sum of VAT breakdown taxable amounts (${fmt2(roundedTaxableSum)}) differs from BT-109 tax exclusive total (${fmt2(totals.taxExclusiveAmount)})`,
            expected: `Sum of BG-23 taxable amounts = ${fmt2(totals.taxExclusiveAmount)}`,
            fix: 'Ensure every invoice line and allowance/charge taxable base is reflected in VAT breakdown',
            location: totalsLoc,
          }),
        );
      }
    }

    // BR-CO-14: BT-110 == sum(BG-23 taxAmount)
    const declaredTaxTotal = totals.taxTotalAmount ?? 0;
    const roundedTaxSum = round2(vatTaxSum);
    if (totals.taxTotalAmount === null && Math.abs(roundedTaxSum) > 0.01) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-14',
          severity: 'fail',
          category: 'vat',
          whatFailed: `Missing document VAT total BT-110 while VAT breakdown sums to ${fmt2(roundedTaxSum)}`,
          expected: `BT-110 = ${fmt2(roundedTaxSum)}`,
          fix: `Add document TaxAmount / TaxTotalAmount equal to ${fmt2(roundedTaxSum)}`,
          location: totalsLoc,
        }),
      );
    } else if (Math.abs(declaredTaxTotal - roundedTaxSum) > taxableTolerance) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-14',
          severity: 'fail',
          category: 'vat',
          whatFailed: `Document VAT total BT-110 (${fmt2(declaredTaxTotal)}) does not equal sum of VAT breakdown tax amounts (${fmt2(roundedTaxSum)})`,
          expected: `BT-110 = ${fmt2(roundedTaxSum)}`,
          fix: `Update TaxAmount / TaxTotalAmount to ${fmt2(roundedTaxSum)}`,
          location: totalsLoc,
        }),
      );
    } else {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-14',
          severity: 'pass',
          category: 'vat',
          whatFailed: `Document VAT total BT-110 matches VAT breakdown (${fmt2(roundedTaxSum)})`,
          expected: `BT-110 = ${fmt2(roundedTaxSum)}`,
          fix: 'None required',
          location: totalsLoc,
        }),
      );
    }
  }

  // BR-CO-15: BT-112 == BT-109 + BT-110
  if (totals.taxExclusiveAmount !== null && totals.taxInclusiveAmount !== null) {
    const expectedTaxIncl = round2(
      totals.taxExclusiveAmount + (totals.taxTotalAmount ?? 0),
    );
    if (Math.abs(totals.taxInclusiveAmount - expectedTaxIncl) > 0.01) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-15',
          severity: 'fail',
          category: 'arithmetic',
          whatFailed: `Tax inclusive total BT-112 is ${fmt2(totals.taxInclusiveAmount)} instead of BT-109 + BT-110 (${fmt2(expectedTaxIncl)})`,
          expected: `BT-112 = ${fmt2(expectedTaxIncl)}`,
          fix: `Set TaxInclusiveAmount / GrandTotalAmount to ${fmt2(expectedTaxIncl)}`,
          location: totalsLoc,
        }),
      );
    } else {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-15',
          severity: 'pass',
          category: 'arithmetic',
          whatFailed: `Tax inclusive total BT-112 verified (${fmt2(expectedTaxIncl)})`,
          expected: `BT-112 = ${fmt2(expectedTaxIncl)}`,
          fix: 'None required',
          location: totalsLoc,
        }),
      );
    }
  }

  // BR-CO-16: BT-115 == BT-112 - BT-113 + BT-114
  if (totals.taxInclusiveAmount !== null && totals.payableAmount !== null) {
    const prepaid = totals.prepaidAmount ?? 0;
    const rounding = totals.roundingAmount ?? 0;
    const expectedPayable = round2(totals.taxInclusiveAmount - prepaid + rounding);
    if (Math.abs(totals.payableAmount - expectedPayable) > 0.01) {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-16',
          severity: 'fail',
          category: 'arithmetic',
          whatFailed: `Payable amount BT-115 is ${fmt2(totals.payableAmount)} instead of BT-112 - BT-113 + BT-114 (${fmt2(expectedPayable)})`,
          expected: `BT-115 = ${fmt2(expectedPayable)}`,
          fix: `Set PayableAmount / DuePayableAmount to ${fmt2(expectedPayable)}`,
          location: totalsLoc,
        }),
      );
    } else {
      diagnostics.push(
        createDiagnostic({
          id: 'BR-CO-16',
          severity: 'pass',
          category: 'arithmetic',
          whatFailed: `Payable amount BT-115 verified (${fmt2(expectedPayable)})`,
          expected: `BT-115 = ${fmt2(expectedPayable)}`,
          fix: 'None required',
          location: totalsLoc,
        }),
      );
    }
  }

  return diagnostics;
}
