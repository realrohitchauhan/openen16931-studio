import type { FormatDetectionResult } from './format-detector';
import type {
  AllowanceChargeItem,
  InvoiceLineItem,
  MonetaryTotals,
  NormalizedInvoice,
  PartySummary,
  PaymentMeansSummary,
  SourceSpan,
  VatBreakdownItem,
} from './invoice-model';
import {
  findChild,
  findChildren,
  findPath,
  getAttr,
  getChildText,
  getPathText,
  type XmlElement,
} from './xml-parser';

function spanOf(el: XmlElement | undefined, xpath?: string): SourceSpan | undefined {
  if (!el) {
    return undefined;
  }
  return {
    line: el.line,
    column: el.column,
    ...(xpath ? { xpath } : {}),
  };
}

export function parseStrictDecimal(raw: string | null | undefined): number | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function normalizeCiiDate(raw: string | undefined, formatCode: string | undefined): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if ((!formatCode || formatCode === '102') && /^\d{8}$/.test(trimmed)) {
    return `${trimmed.slice(0, 4)}-${trimmed.slice(4, 6)}-${trimmed.slice(6, 8)}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function nonEmpty(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function extractUblAllowancesCharges(
  parent: XmlElement | undefined,
  xpathPrefix: string,
): AllowanceChargeItem[] {
  if (!parent) {
    return [];
  }
  return findChildren(parent, 'AllowanceCharge').map((ac, idx) => {
    const indicator = getChildText(ac, 'ChargeIndicator')?.toLowerCase();
    const isCharge = indicator === 'true' || indicator === '1';
    const rawAmount = nonEmpty(getChildText(ac, 'Amount'));
    const rawBase = nonEmpty(getChildText(ac, 'BaseAmount'));
    const rawMult = nonEmpty(getChildText(ac, 'MultiplierFactorNumeric'));
    const taxCat = findChild(ac, 'TaxCategory');

    return {
      isCharge,
      amount: parseStrictDecimal(rawAmount),
      rawAmount,
      baseAmount: parseStrictDecimal(rawBase),
      multiplierFactorPercent: parseStrictDecimal(rawMult),
      reason: nonEmpty(getChildText(ac, 'AllowanceChargeReason')),
      reasonCode: nonEmpty(getChildText(ac, 'AllowanceChargeReasonCode')),
      vatCategoryCode: nonEmpty(getChildText(taxCat, 'ID')),
      vatRate: parseStrictDecimal(nonEmpty(getChildText(taxCat, 'Percent'))),
      location: spanOf(ac, `${xpathPrefix}/AllowanceCharge[${idx + 1}]`),
    };
  });
}

function extractUblParty(
  root: XmlElement,
  wrapperName: 'AccountingSupplierParty' | 'AccountingCustomerParty',
): PartySummary {
  const wrapper = findChild(root, wrapperName);
  const party = findChild(wrapper, 'Party') ?? wrapper;
  const postal = findChild(party, 'PostalAddress');
  const country = findChild(postal, 'Country');
  const legal = findChild(party, 'PartyLegalEntity');
  const partyNameEl = findChild(party, 'PartyName');
  const endpointEl = findChild(party, 'EndpointID');
  const contact = findChild(party, 'Contact');

  const taxSchemes = findChildren(party, 'PartyTaxScheme');
  let vatId: string | null = null;
  let taxRegistrationId: string | null = null;

  for (const pts of taxSchemes) {
    const companyId = nonEmpty(getChildText(pts, 'CompanyID'));
    const schemeId = getChildText(findChild(pts, 'TaxScheme'), 'ID')?.toUpperCase();
    if (!companyId) {
      continue;
    }
    if (schemeId === 'VAT' || schemeId === 'VA') {
      vatId ??= companyId;
    } else {
      taxRegistrationId ??= companyId;
    }
  }

  const legalName = nonEmpty(getChildText(legal, 'RegistrationName'));
  const partyName = nonEmpty(getChildText(partyNameEl, 'Name'));

  return {
    name: legalName ?? partyName,
    tradingName: partyName && legalName && partyName !== legalName ? partyName : null,
    vatId,
    taxRegistrationId,
    legalRegistrationId: nonEmpty(getChildText(legal, 'CompanyID')),
    electronicAddress: nonEmpty(endpointEl?.text),
    electronicAddressScheme: nonEmpty(getAttr(endpointEl, 'schemeID')),
    address: {
      street: nonEmpty(getChildText(postal, 'StreetName')),
      additionalStreet: nonEmpty(getChildText(postal, 'AdditionalStreetName')),
      city: nonEmpty(getChildText(postal, 'CityName')),
      postalCode: nonEmpty(getChildText(postal, 'PostalZone')),
      countrySubdivision: nonEmpty(getChildText(postal, 'CountrySubentity')),
      countryCode: nonEmpty(getChildText(country, 'IdentificationCode')),
      location: spanOf(postal ?? party, `/${root.qname}/${wrapperName}/Party/PostalAddress`),
    },
    contactName: nonEmpty(getChildText(contact, 'Name')),
    contactPhone: nonEmpty(getChildText(contact, 'Telephone')),
    contactEmail: nonEmpty(getChildText(contact, 'ElectronicMail')),
    location: spanOf(party ?? wrapper, `/${root.qname}/${wrapperName}`),
  };
}

function extractUblInvoice(
  root: XmlElement,
  format: FormatDetectionResult,
): NormalizedInvoice {
  const isCreditNote = format.format === 'UBL_CREDIT_NOTE';
  const idEl = findChild(root, 'ID');
  const issueDateEl = findChild(root, 'IssueDate');
  const dueDateEl = findChild(root, 'DueDate');
  const typeCodeEl = findChild(
    root,
    isCreditNote ? 'CreditNoteTypeCode' : 'InvoiceTypeCode',
  );
  const currencyEl = findChild(root, 'DocumentCurrencyCode');
  const taxCurrencyEl = findChild(root, 'TaxCurrencyCode');

  const notes = findChildren(root, 'Note')
    .map((n) => n.text.trim())
    .filter((n) => n.length > 0);

  const paymentMeansEl = findChild(root, 'PaymentMeans');
  const payeeAccount = findChild(paymentMeansEl, 'PayeeFinancialAccount');
  const finBranch = findChild(payeeAccount, 'FinancialInstitutionBranch');
  const paymentMeans: PaymentMeansSummary | null = paymentMeansEl
    ? {
        typeCode: nonEmpty(getChildText(paymentMeansEl, 'PaymentMeansCode')),
        iban: nonEmpty(getChildText(payeeAccount, 'ID')),
        bic: nonEmpty(getChildText(finBranch, 'ID')),
        paymentId: nonEmpty(getChildText(paymentMeansEl, 'PaymentID')),
        location: spanOf(paymentMeansEl, `/${root.qname}/PaymentMeans`),
      }
    : null;

  const lineTag = isCreditNote ? 'CreditNoteLine' : 'InvoiceLine';
  const qtyTag = isCreditNote ? 'CreditedQuantity' : 'InvoicedQuantity';

  const lines: InvoiceLineItem[] = findChildren(root, lineTag).map((lineEl, idx) => {
    const qtyEl = findChild(lineEl, qtyTag);
    const lineExtEl = findChild(lineEl, 'LineExtensionAmount');
    const itemEl = findChild(lineEl, 'Item');
    const priceEl = findChild(lineEl, 'Price');
    const priceAmountEl = findChild(priceEl, 'PriceAmount');
    const baseQtyEl = findChild(priceEl, 'BaseQuantity');
    const taxCatEl = findChild(itemEl, 'ClassifiedTaxCategory');

    const lineAllowancesCharges = extractUblAllowancesCharges(
      lineEl,
      `/${root.qname}/${lineTag}[${idx + 1}]`,
    );

    const rawQty = nonEmpty(qtyEl?.text);
    const rawPrice = nonEmpty(priceAmountEl?.text);
    const rawLineNet = nonEmpty(lineExtEl?.text);
    const rawVatRate = nonEmpty(getChildText(taxCatEl, 'Percent'));

    return {
      id: nonEmpty(getChildText(lineEl, 'ID')),
      name: nonEmpty(getChildText(itemEl, 'Name')),
      description: nonEmpty(getChildText(itemEl, 'Description')),
      quantity: parseStrictDecimal(rawQty),
      rawQuantity: rawQty,
      unitCode: nonEmpty(getAttr(qtyEl, 'unitCode')),
      netPrice: parseStrictDecimal(rawPrice),
      rawNetPrice: rawPrice,
      priceBaseQuantity: parseStrictDecimal(nonEmpty(baseQtyEl?.text)),
      allowances: lineAllowancesCharges.filter((item) => !item.isCharge),
      charges: lineAllowancesCharges.filter((item) => item.isCharge),
      lineNetAmount: parseStrictDecimal(rawLineNet),
      rawLineNetAmount: rawLineNet,
      vatCategoryCode: nonEmpty(getChildText(taxCatEl, 'ID')),
      vatRate: parseStrictDecimal(rawVatRate),
      rawVatRate,
      sellerItemId: nonEmpty(getPathText(itemEl, ['SellersItemIdentification', 'ID'])),
      buyerItemId: nonEmpty(getPathText(itemEl, ['BuyersItemIdentification', 'ID'])),
      location: spanOf(lineEl, `/${root.qname}/${lineTag}[${idx + 1}]`),
    };
  });

  const taxTotals = findChildren(root, 'TaxTotal');
  // Primary TaxTotal in document currency (or first one)
  const docCurrency = nonEmpty(currencyEl?.text);
  const primaryTaxTotal =
    taxTotals.find((tt) => {
      const taxAmtEl = findChild(tt, 'TaxAmount');
      const cid = getAttr(taxAmtEl, 'currencyID');
      return !cid || !docCurrency || cid === docCurrency;
    }) ?? taxTotals[0];

  const vatBreakdown: VatBreakdownItem[] = findChildren(primaryTaxTotal, 'TaxSubtotal').map(
    (sub, idx) => {
      const taxCat = findChild(sub, 'TaxCategory');
      const rawRate = nonEmpty(getChildText(taxCat, 'Percent'));
      const rawTaxable = nonEmpty(getChildText(sub, 'TaxableAmount'));
      const rawTaxAmt = nonEmpty(getChildText(sub, 'TaxAmount'));

      return {
        categoryCode: nonEmpty(getChildText(taxCat, 'ID')),
        rate: parseStrictDecimal(rawRate),
        rawRate,
        taxableAmount: parseStrictDecimal(rawTaxable),
        rawTaxableAmount: rawTaxable,
        taxAmount: parseStrictDecimal(rawTaxAmt),
        rawTaxAmount: rawTaxAmt,
        exemptionReason: nonEmpty(getChildText(taxCat, 'TaxExemptionReason')),
        exemptionReasonCode: nonEmpty(getChildText(taxCat, 'TaxExemptionReasonCode')),
        location: spanOf(sub, `/${root.qname}/TaxTotal/TaxSubtotal[${idx + 1}]`),
      };
    },
  );

  const lmt = findChild(root, 'LegalMonetaryTotal');
  const currencyIds: string[] = [];
  const collectCurrencyAttr = (el: XmlElement | undefined) => {
    const cid = nonEmpty(getAttr(el, 'currencyID'));
    if (cid) {
      currencyIds.push(cid);
    }
  };

  const lineExtEl = findChild(lmt, 'LineExtensionAmount');
  const allowTotEl = findChild(lmt, 'AllowanceTotalAmount');
  const chargeTotEl = findChild(lmt, 'ChargeTotalAmount');
  const taxExclEl = findChild(lmt, 'TaxExclusiveAmount');
  const taxAmtEl = findChild(primaryTaxTotal, 'TaxAmount');
  const taxInclEl = findChild(lmt, 'TaxInclusiveAmount');
  const prepaidEl = findChild(lmt, 'PrepaidAmount');
  const roundingEl = findChild(lmt, 'PayableRoundingAmount');
  const payableEl = findChild(lmt, 'PayableAmount');

  [
    lineExtEl,
    allowTotEl,
    chargeTotEl,
    taxExclEl,
    taxAmtEl,
    taxInclEl,
    prepaidEl,
    roundingEl,
    payableEl,
  ].forEach(collectCurrencyAttr);

  const rawLineExt = nonEmpty(lineExtEl?.text);
  const rawAllowTot = nonEmpty(allowTotEl?.text);
  const rawChargeTot = nonEmpty(chargeTotEl?.text);
  const rawTaxExcl = nonEmpty(taxExclEl?.text);
  const rawTaxAmt = nonEmpty(taxAmtEl?.text);
  const rawTaxIncl = nonEmpty(taxInclEl?.text);
  const rawPrepaid = nonEmpty(prepaidEl?.text);
  const rawRounding = nonEmpty(roundingEl?.text);
  const rawPayable = nonEmpty(payableEl?.text);

  const totals: MonetaryTotals = {
    lineExtensionAmount: parseStrictDecimal(rawLineExt),
    rawLineExtensionAmount: rawLineExt,
    allowanceTotalAmount: parseStrictDecimal(rawAllowTot),
    rawAllowanceTotalAmount: rawAllowTot,
    chargeTotalAmount: parseStrictDecimal(rawChargeTot),
    rawChargeTotalAmount: rawChargeTot,
    taxExclusiveAmount: parseStrictDecimal(rawTaxExcl),
    rawTaxExclusiveAmount: rawTaxExcl,
    taxTotalAmount: parseStrictDecimal(rawTaxAmt),
    rawTaxTotalAmount: rawTaxAmt,
    taxInclusiveAmount: parseStrictDecimal(rawTaxIncl),
    rawTaxInclusiveAmount: rawTaxIncl,
    prepaidAmount: parseStrictDecimal(rawPrepaid),
    rawPrepaidAmount: rawPrepaid,
    roundingAmount: parseStrictDecimal(rawRounding),
    rawRoundingAmount: rawRounding,
    payableAmount: parseStrictDecimal(rawPayable),
    rawPayableAmount: rawPayable,
    currencyIds,
    location: spanOf(lmt, `/${root.qname}/LegalMonetaryTotal`),
  };

  return {
    format: format.format!,
    syntax: format.syntax!,
    documentKind: format.documentKind!,
    customizationId: format.customizationId,
    profileId: format.profileId,
    id: nonEmpty(idEl?.text),
    idLocation: spanOf(idEl, `/${root.qname}/ID`),
    issueDate: nonEmpty(issueDateEl?.text),
    issueDateRaw: nonEmpty(issueDateEl?.text),
    issueDateFormat: 'YYYY-MM-DD',
    issueDateLocation: spanOf(issueDateEl, `/${root.qname}/IssueDate`),
    dueDate: nonEmpty(dueDateEl?.text),
    dueDateRaw: nonEmpty(dueDateEl?.text),
    dueDateFormat: dueDateEl ? 'YYYY-MM-DD' : null,
    dueDateLocation: spanOf(dueDateEl, `/${root.qname}/DueDate`),
    typeCode: nonEmpty(typeCodeEl?.text),
    typeCodeLocation: spanOf(
      typeCodeEl,
      `/${root.qname}/${isCreditNote ? 'CreditNoteTypeCode' : 'InvoiceTypeCode'}`,
    ),
    currencyCode: docCurrency,
    currencyLocation: spanOf(currencyEl, `/${root.qname}/DocumentCurrencyCode`),
    taxCurrencyCode: nonEmpty(taxCurrencyEl?.text),
    buyerReference: nonEmpty(getChildText(root, 'BuyerReference')),
    orderReference: nonEmpty(getPathText(root, ['OrderReference', 'ID'])),
    notes,
    paymentTerms: nonEmpty(getPathText(root, ['PaymentTerms', 'Note'])),
    paymentMeans,
    seller: extractUblParty(root, 'AccountingSupplierParty'),
    buyer: extractUblParty(root, 'AccountingCustomerParty'),
    lines,
    allowancesCharges: extractUblAllowancesCharges(root, `/${root.qname}`),
    vatBreakdown,
    totals,
  };
}

function extractCiiParty(
  agreement: XmlElement | undefined,
  roleTag: 'SellerTradeParty' | 'BuyerTradeParty',
): PartySummary {
  const party = findChild(agreement, roleTag);
  const postal = findChild(party, 'PostalTradeAddress');
  const legal = findChild(party, 'SpecifiedLegalOrganization');
  const uriEl = findPath(party, ['URIUniversalCommunication', 'URIID']);
  const contact = findChild(party, 'DefinedTradeContact');

  const taxRegs = findChildren(party, 'SpecifiedTaxRegistration');
  let vatId: string | null = null;
  let taxRegistrationId: string | null = null;

  for (const reg of taxRegs) {
    const idEl = findChild(reg, 'ID');
    const val = nonEmpty(idEl?.text);
    const scheme = getAttr(idEl, 'schemeID')?.toUpperCase();
    if (!val) {
      continue;
    }
    if (scheme === 'VA' || scheme === 'VAT') {
      vatId ??= val;
    } else {
      taxRegistrationId ??= val;
    }
  }

  return {
    name: nonEmpty(getChildText(party, 'Name')),
    tradingName: nonEmpty(getChildText(legal, 'TradingBusinessName')),
    vatId,
    taxRegistrationId,
    legalRegistrationId: nonEmpty(getChildText(legal, 'ID')),
    electronicAddress: nonEmpty(uriEl?.text),
    electronicAddressScheme: nonEmpty(getAttr(uriEl, 'schemeID')),
    address: {
      street: nonEmpty(getChildText(postal, 'LineOne')),
      additionalStreet: nonEmpty(getChildText(postal, 'LineTwo')),
      city: nonEmpty(getChildText(postal, 'CityName')),
      postalCode: nonEmpty(getChildText(postal, 'PostcodeCode')),
      countrySubdivision: nonEmpty(getChildText(postal, 'CountrySubDivisionName')),
      countryCode: nonEmpty(getChildText(postal, 'CountryID')),
      location: spanOf(postal ?? party, `/CrossIndustryInvoice/.../${roleTag}/PostalTradeAddress`),
    },
    contactName: nonEmpty(getChildText(contact, 'PersonName')),
    contactPhone: nonEmpty(
      getPathText(contact, ['TelephoneUniversalCommunication', 'CompleteNumber']),
    ),
    contactEmail: nonEmpty(
      getPathText(contact, ['EmailURIUniversalCommunication', 'URIID']),
    ),
    location: spanOf(party, `/CrossIndustryInvoice/.../${roleTag}`),
  };
}

function extractCiiAllowancesCharges(
  parent: XmlElement | undefined,
  xpathPrefix: string,
): AllowanceChargeItem[] {
  if (!parent) {
    return [];
  }
  return findChildren(parent, 'SpecifiedTradeAllowanceCharge').map((ac, idx) => {
    const indicator = getPathText(ac, ['ChargeIndicator', 'Indicator'])?.toLowerCase();
    const isCharge = indicator === 'true' || indicator === '1';
    const rawAmount = nonEmpty(getChildText(ac, 'ActualAmount'));
    const rawBase = nonEmpty(getChildText(ac, 'BasisAmount'));
    const rawMult = nonEmpty(getChildText(ac, 'CalculationPercent'));
    const catTax = findChild(ac, 'CategoryTradeTax');

    return {
      isCharge,
      amount: parseStrictDecimal(rawAmount),
      rawAmount,
      baseAmount: parseStrictDecimal(rawBase),
      multiplierFactorPercent: parseStrictDecimal(rawMult),
      reason: nonEmpty(getChildText(ac, 'Reason')),
      reasonCode: nonEmpty(getChildText(ac, 'ReasonCode')),
      vatCategoryCode: nonEmpty(getChildText(catTax, 'CategoryCode')),
      vatRate: parseStrictDecimal(nonEmpty(getChildText(catTax, 'RateApplicablePercent'))),
      location: spanOf(ac, `${xpathPrefix}/SpecifiedTradeAllowanceCharge[${idx + 1}]`),
    };
  });
}

function extractCiiInvoice(
  root: XmlElement,
  format: FormatDetectionResult,
): NormalizedInvoice {
  const doc = findChild(root, 'ExchangedDocument');
  const tx = findChild(root, 'SupplyChainTradeTransaction');
  const agreement = findChild(tx, 'ApplicableHeaderTradeAgreement');
  const settlement = findChild(tx, 'ApplicableHeaderTradeSettlement');

  const idEl = findChild(doc, 'ID');
  const typeCodeEl = findChild(doc, 'TypeCode');
  const issueDtEl = findPath(doc, ['IssueDateTime', 'DateTimeString']);
  const issueDateRaw = nonEmpty(issueDtEl?.text);
  const issueDateFmt = nonEmpty(getAttr(issueDtEl, 'format'));

  const paymentTermsEl = findChild(settlement, 'SpecifiedTradePaymentTerms');
  const dueDtEl = findPath(paymentTermsEl, ['DueDateDateTime', 'DateTimeString']);
  const dueDateRaw = nonEmpty(dueDtEl?.text);
  const dueDateFmt = nonEmpty(getAttr(dueDtEl, 'format'));

  const currencyEl = findChild(settlement, 'InvoiceCurrencyCode');
  const taxCurrencyEl = findChild(settlement, 'TaxCurrencyCode');

  const notes = findChildren(doc, 'IncludedNote')
    .map((n) => getChildText(n, 'Content') ?? '')
    .filter((n) => n.length > 0);

  const pmEl = findChild(settlement, 'SpecifiedTradeSettlementPaymentMeans');
  const payeeAcc = findChild(pmEl, 'PayeePartyCreditorFinancialAccount');
  const payeeInst = findChild(pmEl, 'PayeeSpecifiedCreditorFinancialInstitution');
  const paymentMeans: PaymentMeansSummary | null = pmEl
    ? {
        typeCode: nonEmpty(getChildText(pmEl, 'TypeCode')),
        iban: nonEmpty(getChildText(payeeAcc, 'IBANID')),
        bic: nonEmpty(getChildText(payeeInst, 'BICID')),
        paymentId: nonEmpty(getChildText(settlement, 'PaymentReference')),
        location: spanOf(pmEl, '/CrossIndustryInvoice/.../SpecifiedTradeSettlementPaymentMeans'),
      }
    : null;

  const lines: InvoiceLineItem[] = findChildren(tx, 'IncludedSupplyChainTradeLineItem').map(
    (lineEl, idx) => {
      const lineDoc = findChild(lineEl, 'AssociatedDocumentLineDocument');
      const product = findChild(lineEl, 'SpecifiedTradeProduct');
      const lineAgree = findChild(lineEl, 'SpecifiedLineTradeAgreement');
      const lineDeliv = findChild(lineEl, 'SpecifiedLineTradeDelivery');
      const lineSettle = findChild(lineEl, 'SpecifiedLineTradeSettlement');

      const netPriceEl = findPath(lineAgree, ['NetPriceProductTradePrice', 'ChargeAmount']);
      const baseQtyEl = findPath(lineAgree, ['NetPriceProductTradePrice', 'BasisQuantity']);
      const billedQtyEl = findChild(lineDeliv, 'BilledQuantity');
      const taxEl = findChild(lineSettle, 'ApplicableTradeTax');
      const lineSumEl = findPath(lineSettle, [
        'SpecifiedTradeSettlementLineMonetarySummation',
        'LineTotalAmount',
      ]);

      const lineAC = extractCiiAllowancesCharges(
        lineSettle,
        `/CrossIndustryInvoice/.../IncludedSupplyChainTradeLineItem[${idx + 1}]`,
      );

      const rawQty = nonEmpty(billedQtyEl?.text);
      const rawPrice = nonEmpty(netPriceEl?.text);
      const rawLineNet = nonEmpty(lineSumEl?.text);
      const rawVatRate = nonEmpty(getChildText(taxEl, 'RateApplicablePercent'));

      return {
        id: nonEmpty(getChildText(lineDoc, 'LineID')),
        name: nonEmpty(getChildText(product, 'Name')),
        description: nonEmpty(getChildText(product, 'Description')),
        quantity: parseStrictDecimal(rawQty),
        rawQuantity: rawQty,
        unitCode: nonEmpty(getAttr(billedQtyEl, 'unitCode')),
        netPrice: parseStrictDecimal(rawPrice),
        rawNetPrice: rawPrice,
        priceBaseQuantity: parseStrictDecimal(nonEmpty(baseQtyEl?.text)),
        allowances: lineAC.filter((item) => !item.isCharge),
        charges: lineAC.filter((item) => item.isCharge),
        lineNetAmount: parseStrictDecimal(rawLineNet),
        rawLineNetAmount: rawLineNet,
        vatCategoryCode: nonEmpty(getChildText(taxEl, 'CategoryCode')),
        vatRate: parseStrictDecimal(rawVatRate),
        rawVatRate,
        sellerItemId: nonEmpty(getChildText(product, 'SellerAssignedID')),
        buyerItemId: nonEmpty(getChildText(product, 'BuyerAssignedID')),
        location: spanOf(
          lineEl,
          `/CrossIndustryInvoice/SupplyChainTradeTransaction/IncludedSupplyChainTradeLineItem[${idx + 1}]`,
        ),
      };
    },
  );

  const vatBreakdown: VatBreakdownItem[] = findChildren(settlement, 'ApplicableTradeTax').map(
    (taxEl, idx) => {
      const rawRate = nonEmpty(getChildText(taxEl, 'RateApplicablePercent'));
      const rawTaxable = nonEmpty(getChildText(taxEl, 'BasisAmount'));
      const rawTaxAmt = nonEmpty(getChildText(taxEl, 'CalculatedAmount'));
      return {
        categoryCode: nonEmpty(getChildText(taxEl, 'CategoryCode')),
        rate: parseStrictDecimal(rawRate),
        rawRate,
        taxableAmount: parseStrictDecimal(rawTaxable),
        rawTaxableAmount: rawTaxable,
        taxAmount: parseStrictDecimal(rawTaxAmt),
        rawTaxAmount: rawTaxAmt,
        exemptionReason: nonEmpty(getChildText(taxEl, 'ExemptionReason')),
        exemptionReasonCode: nonEmpty(getChildText(taxEl, 'ExemptionReasonCode')),
        location: spanOf(
          taxEl,
          `/CrossIndustryInvoice/.../ApplicableTradeTax[${idx + 1}]`,
        ),
      };
    },
  );

  const sumEl = findChild(settlement, 'SpecifiedTradeSettlementHeaderMonetarySummation');
  const docCurrency = nonEmpty(currencyEl?.text);
  const taxTotEls = findChildren(sumEl, 'TaxTotalAmount');
  const primaryTaxEl =
    taxTotEls.find((el) => {
      const cid = getAttr(el, 'currencyID');
      return !cid || !docCurrency || cid === docCurrency;
    }) ?? taxTotEls[0];

  const currencyIds: string[] = [];
  for (const el of taxTotEls) {
    const cid = nonEmpty(getAttr(el, 'currencyID'));
    if (cid) {
      currencyIds.push(cid);
    }
  }

  const rawLineExt = nonEmpty(getChildText(sumEl, 'LineTotalAmount'));
  const rawAllowTot = nonEmpty(getChildText(sumEl, 'AllowanceTotalAmount'));
  const rawChargeTot = nonEmpty(getChildText(sumEl, 'ChargeTotalAmount'));
  const rawTaxExcl = nonEmpty(getChildText(sumEl, 'TaxBasisTotalAmount'));
  const rawTaxAmt = nonEmpty(primaryTaxEl?.text);
  const rawTaxIncl = nonEmpty(getChildText(sumEl, 'GrandTotalAmount'));
  const rawPrepaid = nonEmpty(getChildText(sumEl, 'TotalPrepaidAmount'));
  const rawRounding = nonEmpty(getChildText(sumEl, 'RoundingAmount'));
  const rawPayable = nonEmpty(getChildText(sumEl, 'DuePayableAmount'));

  const totals: MonetaryTotals = {
    lineExtensionAmount: parseStrictDecimal(rawLineExt),
    rawLineExtensionAmount: rawLineExt,
    allowanceTotalAmount: parseStrictDecimal(rawAllowTot),
    rawAllowanceTotalAmount: rawAllowTot,
    chargeTotalAmount: parseStrictDecimal(rawChargeTot),
    rawChargeTotalAmount: rawChargeTot,
    taxExclusiveAmount: parseStrictDecimal(rawTaxExcl),
    rawTaxExclusiveAmount: rawTaxExcl,
    taxTotalAmount: parseStrictDecimal(rawTaxAmt),
    rawTaxTotalAmount: rawTaxAmt,
    taxInclusiveAmount: parseStrictDecimal(rawTaxIncl),
    rawTaxInclusiveAmount: rawTaxIncl,
    prepaidAmount: parseStrictDecimal(rawPrepaid),
    rawPrepaidAmount: rawPrepaid,
    roundingAmount: parseStrictDecimal(rawRounding),
    rawRoundingAmount: rawRounding,
    payableAmount: parseStrictDecimal(rawPayable),
    rawPayableAmount: rawPayable,
    currencyIds,
    location: spanOf(
      sumEl,
      '/CrossIndustryInvoice/.../SpecifiedTradeSettlementHeaderMonetarySummation',
    ),
  };

  return {
    format: format.format!,
    syntax: format.syntax!,
    documentKind: format.documentKind!,
    customizationId: format.customizationId,
    profileId: format.profileId,
    id: nonEmpty(idEl?.text),
    idLocation: spanOf(idEl, '/CrossIndustryInvoice/ExchangedDocument/ID'),
    issueDate: normalizeCiiDate(issueDateRaw ?? undefined, issueDateFmt ?? undefined),
    issueDateRaw,
    issueDateFormat: issueDateFmt,
    issueDateLocation: spanOf(
      issueDtEl,
      '/CrossIndustryInvoice/ExchangedDocument/IssueDateTime/DateTimeString',
    ),
    dueDate: normalizeCiiDate(dueDateRaw ?? undefined, dueDateFmt ?? undefined),
    dueDateRaw,
    dueDateFormat: dueDateFmt,
    dueDateLocation: spanOf(
      dueDtEl,
      '/CrossIndustryInvoice/.../SpecifiedTradePaymentTerms/DueDateDateTime/DateTimeString',
    ),
    typeCode: nonEmpty(typeCodeEl?.text),
    typeCodeLocation: spanOf(typeCodeEl, '/CrossIndustryInvoice/ExchangedDocument/TypeCode'),
    currencyCode: docCurrency,
    currencyLocation: spanOf(
      currencyEl,
      '/CrossIndustryInvoice/.../ApplicableHeaderTradeSettlement/InvoiceCurrencyCode',
    ),
    taxCurrencyCode: nonEmpty(taxCurrencyEl?.text),
    buyerReference: nonEmpty(getChildText(agreement, 'BuyerReference')),
    orderReference: nonEmpty(
      getPathText(agreement, ['BuyerOrderReferencedDocument', 'IssuerAssignedID']),
    ),
    notes,
    paymentTerms: nonEmpty(getChildText(paymentTermsEl, 'Description')),
    paymentMeans,
    seller: extractCiiParty(agreement, 'SellerTradeParty'),
    buyer: extractCiiParty(agreement, 'BuyerTradeParty'),
    lines,
    allowancesCharges: extractCiiAllowancesCharges(
      settlement,
      '/CrossIndustryInvoice/.../ApplicableHeaderTradeSettlement',
    ),
    vatBreakdown,
    totals,
  };
}

export function extractNormalizedInvoice(
  root: XmlElement,
  format: FormatDetectionResult,
): NormalizedInvoice {
  if (format.syntax === 'CII') {
    return extractCiiInvoice(root, format);
  }
  return extractUblInvoice(root, format);
}
