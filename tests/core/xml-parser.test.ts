import { describe, expect, it } from 'vitest';
import {
  findChild,
  findPath,
  getAttr,
  getPathText,
  parseXml,
} from '../../src/core';

const DIAGNOSTIC_FORMAT_REGEX = /^\[[A-Z0-9-]+\] — .+\. Expected: .+\. Fix: .+\.$/;

describe('parseXml (C1 safe XML parser)', () => {
  it('parses a UBL 2.1 Invoice with namespaces, attributes, comments, CDATA, and line tracking', () => {
    const xml = `\uFEFF<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo UBL invoice -->
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017</cbc:CustomizationID>
  <cbc:ID>INV-2026-001</cbc:ID>
  <cbc:Note><![CDATA[Services & Consulting <Phase 1>]]></cbc:Note>
  <cac:LegalMonetaryTotal>
    <cbc:PayableAmount currencyID="EUR">119.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
</Invoice>`;

    const result = parseXml(xml);
    expect(result.ok).toBe(true);
    expect(result.diagnostics).toEqual([]);
    expect(result.xmlDeclaration).toEqual({ version: '1.0', encoding: 'UTF-8' });
    expect(result.root?.localName).toBe('Invoice');
    expect(result.root?.namespaceURI).toBe(
      'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
    );
    expect(result.root?.line).toBe(3);

    expect(getPathText(result.root, ['ID'])).toBe('INV-2026-001');
    expect(getPathText(result.root, ['Note'])).toBe('Services & Consulting <Phase 1>');

    const payable = findPath(result.root, ['LegalMonetaryTotal', 'PayableAmount']);
    expect(payable?.text).toBe('119.00');
    expect(payable?.namespaceURI).toBe(
      'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
    );
    expect(getAttr(payable, 'currencyID')).toBe('EUR');
    expect(findChild(result.root, 'LegalMonetaryTotal')?.line).toBe(9);
  });

  it('decodes predefined and numeric entities without double-unescaping', () => {
    const xml = `<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
      <cbc:Note>M&amp;uuml;ller &amp; Co &lt;EUR &#x20AC; &#8364;&gt;</cbc:Note>
    </Invoice>`;

    const result = parseXml(xml);
    expect(result.ok).toBe(true);
    expect(getPathText(result.root, ['Note'])).toBe('M&uuml;ller & Co <EUR € €>');
  });

  it('rejects empty input with [XML-001]', () => {
    const result = parseXml('   \n\t  ');
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.id).toBe('XML-001');
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
  });

  it('rejects illegal control characters with [XML-002]', () => {
    const result = parseXml('<Invoice>\u0007</Invoice>');
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.id).toBe('XML-002');
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
  });

  it('rejects DOCTYPE and ENTITY XXE declarations with [XML-003]', () => {
    const xxe = `<?xml version="1.0"?>
<!DOCTYPE foo [
  <!ENTITY xxe SYSTEM "file:///etc/passwd">
]>
<Invoice>&xxe;</Invoice>`;

    const result = parseXml(xxe);
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.id).toBe('XML-003');
    expect(result.diagnostics[0]?.location?.line).toBe(2);
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
  });

  it('rejects undeclared custom entity references (Billion Laughs / XXE) with [XML-004]', () => {
    const result = parseXml('<Invoice><ID>&lol9;</ID></Invoice>');
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.id).toBe('XML-004');
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
  });

  it('rejects mismatched closing tags and duplicate attributes with [XML-005]', () => {
    const mismatched = parseXml('<Invoice>\n  <ID>123</Name>\n</Invoice>');
    expect(mismatched.ok).toBe(false);
    expect(mismatched.diagnostics[0]?.id).toBe('XML-005');
    expect(mismatched.diagnostics[0]?.location?.line).toBe(2);
    expect(mismatched.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);

    const dupAttr = parseXml('<Invoice id="1" id="2" />');
    expect(dupAttr.ok).toBe(false);
    expect(dupAttr.diagnostics[0]?.id).toBe('XML-005');
  });

  it('rejects multiple root elements with [XML-006]', () => {
    const result = parseXml('<Invoice /><Invoice />');
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.id).toBe('XML-006');
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
  });

  it('rejects unbound namespace prefixes with [XML-007]', () => {
    const result = parseXml('<ubl:Invoice><cbc:ID>1</cbc:ID></ubl:Invoice>');
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.id).toBe('XML-007');
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
  });

  it('enforces nesting depth limits with [XML-008]', () => {
    const deep = '<a><b><c><d/></c></b></a>';
    const result = parseXml(deep, { maxDepth: 3 });
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.id).toBe('XML-008');
    expect(result.diagnostics[0]?.message).toMatch(DIAGNOSTIC_FORMAT_REGEX);
  });
});
