import type { DocumentKind, InvoiceFormat, InvoiceSyntax } from './format-detector';

export interface SourceSpan {
  line: number;
  column: number;
  xpath?: string;
}

export interface PostalAddress {
  street: string | null;
  additionalStreet: string | null;
  city: string | null;
  postalCode: string | null;
  countrySubdivision: string | null;
  countryCode: string | null;
  location?: SourceSpan;
}

export interface PartySummary {
  name: string | null;
  tradingName: string | null;
  vatId: string | null;
  taxRegistrationId: string | null;
  legalRegistrationId: string | null;
  electronicAddress: string | null;
  electronicAddressScheme: string | null;
  address: PostalAddress;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  location?: SourceSpan;
}

export interface AllowanceChargeItem {
  isCharge: boolean;
  amount: number | null;
  rawAmount: string | null;
  baseAmount: number | null;
  multiplierFactorPercent: number | null;
  reason: string | null;
  reasonCode: string | null;
  vatCategoryCode: string | null;
  vatRate: number | null;
  location?: SourceSpan;
}

export interface VatBreakdownItem {
  categoryCode: string | null;
  rate: number | null;
  rawRate: string | null;
  taxableAmount: number | null;
  rawTaxableAmount: string | null;
  taxAmount: number | null;
  rawTaxAmount: string | null;
  exemptionReason: string | null;
  exemptionReasonCode: string | null;
  location?: SourceSpan;
}

export interface InvoiceLineItem {
  id: string | null;
  name: string | null;
  description: string | null;
  quantity: number | null;
  rawQuantity: string | null;
  unitCode: string | null;
  netPrice: number | null;
  rawNetPrice: string | null;
  priceBaseQuantity: number | null;
  allowances: AllowanceChargeItem[];
  charges: AllowanceChargeItem[];
  lineNetAmount: number | null;
  rawLineNetAmount: string | null;
  vatCategoryCode: string | null;
  vatRate: number | null;
  rawVatRate: string | null;
  sellerItemId: string | null;
  buyerItemId: string | null;
  location?: SourceSpan;
}

export interface MonetaryTotals {
  lineExtensionAmount: number | null;
  rawLineExtensionAmount: string | null;
  allowanceTotalAmount: number | null;
  rawAllowanceTotalAmount: string | null;
  chargeTotalAmount: number | null;
  rawChargeTotalAmount: string | null;
  taxExclusiveAmount: number | null;
  rawTaxExclusiveAmount: string | null;
  taxTotalAmount: number | null;
  rawTaxTotalAmount: string | null;
  taxInclusiveAmount: number | null;
  rawTaxInclusiveAmount: string | null;
  prepaidAmount: number | null;
  rawPrepaidAmount: string | null;
  roundingAmount: number | null;
  rawRoundingAmount: string | null;
  payableAmount: number | null;
  rawPayableAmount: string | null;
  currencyIds: string[];
  location?: SourceSpan;
}

export interface PaymentMeansSummary {
  typeCode: string | null;
  iban: string | null;
  bic: string | null;
  paymentId: string | null;
  location?: SourceSpan;
}

export interface NormalizedInvoice {
  format: InvoiceFormat;
  syntax: InvoiceSyntax;
  documentKind: DocumentKind;
  customizationId: string | null;
  profileId: string | null;
  id: string | null;
  idLocation?: SourceSpan;
  issueDate: string | null;
  issueDateRaw: string | null;
  issueDateFormat: string | null;
  issueDateLocation?: SourceSpan;
  dueDate: string | null;
  dueDateRaw: string | null;
  dueDateFormat: string | null;
  dueDateLocation?: SourceSpan;
  typeCode: string | null;
  typeCodeLocation?: SourceSpan;
  currencyCode: string | null;
  currencyLocation?: SourceSpan;
  taxCurrencyCode: string | null;
  buyerReference: string | null;
  orderReference: string | null;
  notes: string[];
  paymentTerms: string | null;
  paymentMeans: PaymentMeansSummary | null;
  seller: PartySummary;
  buyer: PartySummary;
  lines: InvoiceLineItem[];
  allowancesCharges: AllowanceChargeItem[];
  vatBreakdown: VatBreakdownItem[];
  totals: MonetaryTotals;
}
