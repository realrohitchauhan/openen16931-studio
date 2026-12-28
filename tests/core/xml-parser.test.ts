import { describe, expect, it } from 'vitest'
import {
  EN16931_NAMESPACES,
  findChildren,
  getChildText,
  getPathText,
  parseInvoiceXml,
} from '../../src/core/index.ts'

const VALID_UBL_INVOICE = `\uFEFF<?xml version="1.0" encoding="UTF-8"?>
<!-- Sample EN 16931 UBL 2.1 Invoice -->
<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"
         xmlns:cac="${EN16931_NAMESPACES.ublCommonAggregate}"
         xmlns:cbc="${EN16931_NAMESPACES.ublCommonBasic}">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>INV-2026-001</cbc:ID>
  <cbc:IssueDate>2026-12-28</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:Note><![CDATA[Ref <!DOCTYPE literal> & terms]]></cbc:Note>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyName>
        <cbc:Name>ACME GmbH &amp; Co. KG &#x20AC;</cbc:Name>
      </cac:PartyName>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>
  </cac:InvoiceLine>
  <cac:InvoiceLine>
    <cbc:ID>2</cbc:ID>
    <cbc:LineExtensionAmount currencyID="EUR">50.00</cbc:LineExtensionAmount>
  </cac:InvoiceLine>
</Invoice>`

const VALID_UBL_CREDIT_NOTE = `<?xml version="1.0" encoding="UTF-8"?>
<CreditNote xmlns="${EN16931_NAMESPACES.ublCreditNote}"
            xmlns:cac="${EN16931_NAMESPACES.ublCommonAggregate}"
            xmlns:cbc="${EN16931_NAMESPACES.ublCommonBasic}">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017</cbc:CustomizationID>
  <cbc:ID>CN-2026-001</cbc:ID>
  <cbc:CreditNoteTypeCode>381</cbc:CreditNoteTypeCode>
</CreditNote>`

const VALID_CII_INVOICE = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice
  xmlns:rsm="${EN16931_NAMESPACES.ciiCrossIndustryInvoice}"
  xmlns:ram="${EN16931_NAMESPACES.ciiReusableAggregate}"
  xmlns:udt="${EN16931_NAMESPACES.ciiUnqualifiedDataType}">
  <rsm:ExchangedDocumentContext>
    <ram:BusinessProcessSpecifiedDocumentContextParameter>
      <ram:ID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</ram:ID>
    </ram:BusinessProcessSpecifiedDocumentContextParameter>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017#conformant#urn:factur-x.eu:1p0:en16931</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>CII-2026-042</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime>
      <udt:DateTimeString format="102">20261228</udt:DateTimeString>
    </ram:IssueDateTime>
  </rsm:ExchangedDocument>
</rsm:CrossIndustryInvoice>`

const DIAGNOSTIC_FORMAT_RE = /^\[[^\]]+\] — .+\. Expected: .+\. Fix: .+\.$/

describe('parseInvoiceXml (C1)', () => {
  it('parses a valid UBL 2.1 Invoice and detects EN 16931 profile', () => {
    const result = parseInvoiceXml(VALID_UBL_INVOICE)

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.diagnostics).toEqual([])
    expect(result.format).toEqual({
      syntax: 'UBL-2.1',
      format: 'ubl-invoice',
      documentKind: 'Invoice',
      rootLocalName: 'Invoice',
      rootNamespace: EN16931_NAMESPACES.ublInvoice,
      customizationId:
        'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
      profileId: 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0',
      isEn16931Profile: true,
      typeCode: '380',
      xmlEncoding: 'UTF-8',
    })

    expect(getChildText(result.root, 'ID')).toBe('INV-2026-001')
    expect(getChildText(result.root, 'Note')).toBe('Ref <!DOCTYPE literal> & terms')
    expect(
      getPathText(result.root, ['AccountingSupplierParty', 'Party', 'PartyName', 'Name']),
    ).toBe('ACME GmbH & Co. KG €')
    expect(findChildren(result.root, 'InvoiceLine')).toHaveLength(2)
    expect(result.root.line).toBe(3)
    expect(result.root.column).toBe(1)
  })

  it('parses a valid UBL 2.1 CreditNote', () => {
    const result = parseInvoiceXml(VALID_UBL_CREDIT_NOTE)

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.diagnostics).toEqual([])
    expect(result.format.syntax).toBe('UBL-2.1')
    expect(result.format.format).toBe('ubl-credit-note')
    expect(result.format.documentKind).toBe('CreditNote')
    expect(result.format.typeCode).toBe('381')
  })

  it('parses a valid CII CrossIndustryInvoice and distinguishes CreditNote typeCode 381', () => {
    const invoiceResult = parseInvoiceXml(VALID_CII_INVOICE)

    expect(invoiceResult.ok).toBe(true)
    if (!invoiceResult.ok) return

    expect(invoiceResult.diagnostics).toEqual([])
    expect(invoiceResult.format).toMatchObject({
      syntax: 'CII',
      format: 'cii',
      documentKind: 'Invoice',
      rootLocalName: 'CrossIndustryInvoice',
      rootNamespace: EN16931_NAMESPACES.ciiCrossIndustryInvoice,
      isEn16931Profile: true,
      typeCode: '380',
      xmlEncoding: 'UTF-8',
    })
    expect(getPathText(invoiceResult.root, ['ExchangedDocument', 'ID'])).toBe('CII-2026-042')

    const creditNoteXml = VALID_CII_INVOICE.replace(
      '<ram:TypeCode>380</ram:TypeCode>',
      '<ram:TypeCode>381</ram:TypeCode>',
    )
    const cnResult = parseInvoiceXml(creditNoteXml)
    expect(cnResult.ok).toBe(true)
    if (!cnResult.ok) return
    expect(cnResult.format.documentKind).toBe('CreditNote')
    expect(cnResult.format.typeCode).toBe('381')
  })

  it('emits EN16931-PROF-001 warning when CustomizationID is missing', () => {
    const xml = `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"><ID>1</ID></Invoice>`
    const result = parseInvoiceXml(xml)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.format.isEn16931Profile).toBe(false)
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]?.ruleId).toBe('EN16931-PROF-001')
    expect(result.diagnostics[0]?.severity).toBe('warning')
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
  })

  it('rejects empty input with XML-001', () => {
    const result = parseInvoiceXml('   \n\t  ')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostics[0]?.ruleId).toBe('XML-001')
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
  })

  it('rejects DOCTYPE and XXE entity expansion attempts', () => {
    const doctypeXxe = `<?xml version="1.0"?>
<!DOCTYPE Invoice [
  <!ENTITY xxe SYSTEM "file:///etc/passwd">
]>
<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"><Note>&xxe;</Note></Invoice>`

    const r1 = parseInvoiceXml(doctypeXxe)
    expect(r1.ok).toBe(false)
    if (!r1.ok) {
      expect(r1.diagnostics[0]?.ruleId).toBe('XML-002')
      expect(r1.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
    }

    const standaloneEntity = `<!entity lol "bomb"><Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"/>`
    const r2 = parseInvoiceXml(standaloneEntity)
    expect(r2.ok).toBe(false)
    if (!r2.ok) {
      expect(r2.diagnostics[0]?.ruleId).toBe('XML-003')
      expect(r2.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
    }

    const customEntityRef = `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"><Note>&lol9;</Note></Invoice>`
    const r3 = parseInvoiceXml(customEntityRef)
    expect(r3.ok).toBe(false)
    if (!r3.ok) {
      expect(r3.diagnostics[0]?.ruleId).toBe('XML-004')
      expect(r3.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
    }

    const nulCharRef = `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"><Note>&#0;</Note></Invoice>`
    const r4 = parseInvoiceXml(nulCharRef)
    expect(r4.ok).toBe(false)
    if (!r4.ok) {
      expect(r4.diagnostics[0]?.ruleId).toBe('XML-004')
      expect(r4.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
    }
  })

  it('rejects malformed XML with XML-005 diagnostics', () => {
    const cases: readonly string[] = [
      `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"><ID>1</Wrong></Invoice>`,
      `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"><ID>1</Invoice>`,
      `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}" id="1" id="2"/>`,
      `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"/><Invoice/>`,
      `<!-- unclosed comment <Invoice/>`,
      `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}" bad=unquoted/>`,
      `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}" note="a<b"/>`,
      `<!-- bad -- comment --><Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"/>`,
    ]

    for (const xml of cases) {
      const result = parseInvoiceXml(xml)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.diagnostics[0]?.ruleId).toBe('XML-005')
        expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
      }
    }
  })

  it('rejects unknown non-invoice roots with XML-007', () => {
    const result = parseInvoiceXml('<?xml version="1.0"?><PurchaseOrder><ID>PO-1</ID></PurchaseOrder>')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostics[0]?.ruleId).toBe('XML-007')
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
  })

  it('rejects recognized roots with missing or wrong namespace with XML-008', () => {
    const noNs = parseInvoiceXml('<Invoice><ID>1</ID></Invoice>')
    expect(noNs.ok).toBe(false)
    if (!noNs.ok) {
      expect(noNs.diagnostics[0]?.ruleId).toBe('XML-008')
      expect(noNs.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
    }

    const wrongNs = parseInvoiceXml(
      `<CrossIndustryInvoice xmlns="urn:example:wrong"/>`,
    )
    expect(wrongNs.ok).toBe(false)
    if (!wrongNs.ok) {
      expect(wrongNs.diagnostics[0]?.ruleId).toBe('XML-008')
      expect(wrongNs.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
    }
  })

  it('rejects unbound namespace prefixes with XML-009', () => {
    const result = parseInvoiceXml(
      `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"><cbc:ID>1</cbc:ID></Invoice>`,
    )

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostics[0]?.ruleId).toBe('XML-009')
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
  })

  it('enforces nesting depth and node count safety limits with XML-006', () => {
    const deepXml = `<Invoice xmlns="${EN16931_NAMESPACES.ublInvoice}"><a><b><c><d/></c></b></a></Invoice>`
    const depthResult = parseInvoiceXml(deepXml, { maxDepth: 3 })
    expect(depthResult.ok).toBe(false)
    if (!depthResult.ok) {
      expect(depthResult.diagnostics[0]?.ruleId).toBe('XML-006')
      expect(depthResult.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
    }

    const nodeResult = parseInvoiceXml(VALID_UBL_INVOICE, { maxNodes: 5 })
    expect(nodeResult.ok).toBe(false)
    if (!nodeResult.ok) {
      expect(nodeResult.diagnostics[0]?.ruleId).toBe('XML-006')
      expect(nodeResult.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_RE)
    }
  })
})
