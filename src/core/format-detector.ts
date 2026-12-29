import { createDiagnostic, type Diagnostic } from './diagnostics';
import { getPathText, type XmlElement } from './xml-parser';

export const UBL_INVOICE_NS = 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2';
export const UBL_CREDIT_NOTE_NS = 'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2';
export const UBL_CAC_NS =
  'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2';
export const UBL_CBC_NS =
  'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2';

export const CII_RSM_NS =
  'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100';
export const CII_RAM_NS =
  'urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100';
export const CII_UDT_NS =
  'urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100';
export const CII_QDT_NS =
  'urn:un:unece:uncefact:data:standard:QualifiedDataType:100';

export const EN16931_CUSTOMIZATION_PREFIX = 'urn:cen.eu:en16931:2017';

export type InvoiceSyntax = 'UBL' | 'CII';
export type InvoiceFormat = 'UBL_INVOICE' | 'UBL_CREDIT_NOTE' | 'CII';
export type DocumentKind = 'invoice' | 'credit-note';

export interface FormatDetectionResult {
  supported: boolean;
  syntax: InvoiceSyntax | null;
  format: InvoiceFormat | null;
  documentKind: DocumentKind | null;
  rootLocalName: string;
  rootNamespaceURI: string;
  customizationId: string | null;
  profileId: string | null;
  typeCode: string | null;
  diagnostics: Diagnostic[];
}

const CII_CREDIT_NOTE_TYPE_CODES = new Set(['81', '83', '261', '381', '396']);

export function detectInvoiceFormat(root: XmlElement): FormatDetectionResult {
  const diagnostics: Diagnostic[] = [];
  const rootLocalName = root.localName;
  const rootNamespaceURI = root.namespaceURI;
  const rootLoc = { line: root.line, column: root.column, xpath: `/${root.qname}` };

  let syntax: InvoiceSyntax;
  let format: InvoiceFormat;

  if (rootLocalName === 'Invoice') {
    if (rootNamespaceURI !== UBL_INVOICE_NS) {
      diagnostics.push(
        createDiagnostic({
          id: 'FMT-002',
          severity: 'fail',
          category: 'format',
          whatFailed: `UBL Invoice root has unsupported namespace "${rootNamespaceURI || '(none)'}"`,
          expected: `Root namespace "${UBL_INVOICE_NS}"`,
          fix: `Add xmlns="${UBL_INVOICE_NS}" on the <Invoice> root element`,
          location: rootLoc,
        }),
      );
      return {
        supported: false,
        syntax: null,
        format: null,
        documentKind: null,
        rootLocalName,
        rootNamespaceURI,
        customizationId: null,
        profileId: null,
        typeCode: null,
        diagnostics,
      };
    }
    syntax = 'UBL';
    format = 'UBL_INVOICE';
  } else if (rootLocalName === 'CreditNote') {
    if (rootNamespaceURI !== UBL_CREDIT_NOTE_NS) {
      diagnostics.push(
        createDiagnostic({
          id: 'FMT-002',
          severity: 'fail',
          category: 'format',
          whatFailed: `UBL CreditNote root has unsupported namespace "${rootNamespaceURI || '(none)'}"`,
          expected: `Root namespace "${UBL_CREDIT_NOTE_NS}"`,
          fix: `Add xmlns="${UBL_CREDIT_NOTE_NS}" on the <CreditNote> root element`,
          location: rootLoc,
        }),
      );
      return {
        supported: false,
        syntax: null,
        format: null,
        documentKind: null,
        rootLocalName,
        rootNamespaceURI,
        customizationId: null,
        profileId: null,
        typeCode: null,
        diagnostics,
      };
    }
    syntax = 'UBL';
    format = 'UBL_CREDIT_NOTE';
  } else if (rootLocalName === 'CrossIndustryInvoice') {
    if (rootNamespaceURI !== CII_RSM_NS) {
      diagnostics.push(
        createDiagnostic({
          id: 'FMT-002',
          severity: 'fail',
          category: 'format',
          whatFailed: `CII CrossIndustryInvoice root has unsupported namespace "${rootNamespaceURI || '(none)'}"`,
          expected: `Root namespace "${CII_RSM_NS}"`,
          fix: `Declare xmlns:rsm="${CII_RSM_NS}" on the <CrossIndustryInvoice> root element`,
          location: rootLoc,
        }),
      );
      return {
        supported: false,
        syntax: null,
        format: null,
        documentKind: null,
        rootLocalName,
        rootNamespaceURI,
        customizationId: null,
        profileId: null,
        typeCode: null,
        diagnostics,
      };
    }
    syntax = 'CII';
    format = 'CII';
  } else {
    diagnostics.push(
      createDiagnostic({
        id: 'FMT-001',
        severity: 'fail',
        category: 'format',
        whatFailed: `Unknown root element <${root.qname}>`,
        expected: 'UBL 2.1 <Invoice> / <CreditNote> or UN/CEFACT CII <CrossIndustryInvoice>',
        fix: 'Provide a valid EN 16931 UBL 2.1 or UN/CEFACT CII e-invoice XML document',
        location: rootLoc,
      }),
    );
    return {
      supported: false,
      syntax: null,
      format: null,
      documentKind: null,
      rootLocalName,
      rootNamespaceURI,
      customizationId: null,
      profileId: null,
      typeCode: null,
      diagnostics,
    };
  }

  const customizationId =
    syntax === 'UBL'
      ? (getPathText(root, ['CustomizationID']) ?? null)
      : (getPathText(root, [
          'ExchangedDocumentContext',
          'GuidelineSpecifiedDocumentContextParameter',
          'ID',
        ]) ?? null);

  const profileId =
    syntax === 'UBL'
      ? (getPathText(root, ['ProfileID']) ?? null)
      : (getPathText(root, [
          'ExchangedDocumentContext',
          'BusinessProcessSpecifiedDocumentContextParameter',
          'ID',
        ]) ?? null);

  const typeCode =
    syntax === 'UBL'
      ? format === 'UBL_CREDIT_NOTE'
        ? (getPathText(root, ['CreditNoteTypeCode']) ?? null)
        : (getPathText(root, ['InvoiceTypeCode']) ?? null)
      : (getPathText(root, ['ExchangedDocument', 'TypeCode']) ?? null);

  const documentKind: DocumentKind =
    format === 'UBL_CREDIT_NOTE' ||
    (syntax === 'CII' && Boolean(typeCode && CII_CREDIT_NOTE_TYPE_CODES.has(typeCode)))
      ? 'credit-note'
      : 'invoice';

  diagnostics.push(
    createDiagnostic({
      id: 'FMT-001',
      severity: 'pass',
      category: 'format',
      whatFailed: `Detected supported ${format === 'CII' ? 'UN/CEFACT CII' : format === 'UBL_CREDIT_NOTE' ? 'UBL 2.1 CreditNote' : 'UBL 2.1 Invoice'} root`,
      expected: 'UBL 2.1 Invoice/CreditNote or UN/CEFACT CII CrossIndustryInvoice',
      fix: 'None required',
      location: rootLoc,
    }),
  );

  if (!customizationId || !customizationId.includes(EN16931_CUSTOMIZATION_PREFIX)) {
    diagnostics.push(
      createDiagnostic({
        id: 'PROF-001',
        severity: 'warn',
        category: 'profile',
        whatFailed: customizationId
          ? `CustomizationID "${customizationId}" does not reference EN 16931 profile`
          : 'Missing EN 16931 CustomizationID (BT-24)',
        expected: `CustomizationID containing "${EN16931_CUSTOMIZATION_PREFIX}"`,
        fix: `Set BT-24 CustomizationID to "${EN16931_CUSTOMIZATION_PREFIX}" or an EN 16931 CIUS URN`,
        location: rootLoc,
      }),
    );
  } else {
    diagnostics.push(
      createDiagnostic({
        id: 'PROF-001',
        severity: 'pass',
        category: 'profile',
        whatFailed: `EN 16931 CustomizationID declared (${customizationId})`,
        expected: `CustomizationID containing "${EN16931_CUSTOMIZATION_PREFIX}"`,
        fix: 'None required',
        location: rootLoc,
      }),
    );
  }

  return {
    supported: true,
    syntax,
    format,
    documentKind,
    rootLocalName,
    rootNamespaceURI,
    customizationId,
    profileId,
    typeCode,
    diagnostics,
  };
}
