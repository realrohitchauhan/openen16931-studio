import { createDiagnostic, type Diagnostic } from './diagnostics';

export interface XmlAttribute {
  qname: string;
  prefix: string;
  localName: string;
  namespaceURI: string;
  value: string;
  line: number;
  column: number;
}

export interface XmlElement {
  qname: string;
  prefix: string;
  localName: string;
  namespaceURI: string;
  attributes: XmlAttribute[];
  namespaces: Record<string, string>;
  children: XmlElement[];
  text: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
}

export interface XmlParserLimits {
  maxDepth: number;
  maxNodes: number;
  maxAttributesPerElement: number;
  maxChars: number;
}

export const DEFAULT_XML_PARSER_LIMITS: XmlParserLimits = {
  maxDepth: 128,
  maxNodes: 100_000,
  maxAttributesPerElement: 128,
  maxChars: 25 * 1024 * 1024,
};

export interface XmlParseResult {
  ok: boolean;
  root: XmlElement | null;
  diagnostics: Diagnostic[];
  xmlDeclaration: {
    version?: string;
    encoding?: string;
    standalone?: string;
  } | null;
  nodeCount: number;
  maxDepthReached: number;
}

interface LineIndex {
  lineStarts: number[];
}

function buildLineIndex(source: string): LineIndex {
  const lineStarts: number[] = [0];
  for (let i = 0; i < source.length; i++) {
    if (source.charCodeAt(i) === 10) {
      lineStarts.push(i + 1);
    }
  }
  return { lineStarts };
}

function getLineCol(index: LineIndex, offset: number): { line: number; column: number } {
  const { lineStarts } = index;
  let low = 0;
  let high = lineStarts.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const start = lineStarts[mid] ?? 0;
    if (start <= offset) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  const lineIdx = Math.max(0, high);
  const lineStart = lineStarts[lineIdx] ?? 0;
  return {
    line: lineIdx + 1,
    column: offset - lineStart + 1,
  };
}

function isWhitespaceChar(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13;
}

function isXmlNameStartChar(code: number): boolean {
  return (
    code === 58 || // ':'
    code === 95 || // '_'
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122) || // a-z
    (code >= 0xc0 && code <= 0xd6) ||
    (code >= 0xd8 && code <= 0xf6) ||
    (code >= 0xf8 && code <= 0x2ff) ||
    (code >= 0x370 && code <= 0x37d) ||
    (code >= 0x37f && code <= 0x1fff) ||
    (code >= 0x200c && code <= 0x200d) ||
    (code >= 0x2070 && code <= 0x218f) ||
    (code >= 0x2c00 && code <= 0x2fef) ||
    (code >= 0x3001 && code <= 0xd7ff) ||
    (code >= 0xf900 && code <= 0xfdcf) ||
    (code >= 0xfdf0 && code <= 0xfffd)
  );
}

function isXmlNameChar(code: number): boolean {
  return (
    isXmlNameStartChar(code) ||
    code === 45 || // '-'
    code === 46 || // '.'
    (code >= 48 && code <= 57) || // 0-9
    code === 0xb7 ||
    (code >= 0x0300 && code <= 0x036f) ||
    (code >= 0x203f && code <= 0x2040)
  );
}

function isLegalXmlCodePoint(cp: number): boolean {
  return (
    cp === 0x9 ||
    cp === 0xa ||
    cp === 0xd ||
    (cp >= 0x20 && cp <= 0xd7ff) ||
    (cp >= 0xe000 && cp <= 0xfffd) ||
    (cp >= 0x10000 && cp <= 0x10ffff)
  );
}

function splitQName(qname: string): { prefix: string; localName: string } | null {
  const colonIdx = qname.indexOf(':');
  if (colonIdx === -1) {
    return { prefix: '', localName: qname };
  }
  if (colonIdx === 0 || colonIdx === qname.length - 1) {
    return null;
  }
  if (qname.indexOf(':', colonIdx + 1) !== -1) {
    return null;
  }
  return {
    prefix: qname.slice(0, colonIdx),
    localName: qname.slice(colonIdx + 1),
  };
}

const PREDEFINED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

const XML_NAMESPACE_URI = 'http://www.w3.org/XML/1998/namespace';
const XMLNS_NAMESPACE_URI = 'http://www.w3.org/2000/xmlns/';

class XmlSyntaxError extends Error {
  readonly diagnostic: Diagnostic;

  constructor(diagnostic: Diagnostic) {
    super(diagnostic.message);
    this.diagnostic = diagnostic;
  }
}

export function parseXml(
  rawInput: string,
  partialLimits?: Partial<XmlParserLimits>,
): XmlParseResult {
  const limits: XmlParserLimits = {
    ...DEFAULT_XML_PARSER_LIMITS,
    ...partialLimits,
  };

  const failResult = (diagnostic: Diagnostic): XmlParseResult => ({
    ok: false,
    root: null,
    diagnostics: [diagnostic],
    xmlDeclaration: null,
    nodeCount: 0,
    maxDepthReached: 0,
  });

  if (typeof rawInput !== 'string') {
    return failResult(
      createDiagnostic({
        id: 'XML-001',
        severity: 'fail',
        category: 'syntax',
        whatFailed: 'Input is not a valid XML string',
        expected: 'A non-empty UTF-8 XML document string',
        fix: 'Provide valid UBL 2.1 or UN/CEFACT CII XML text',
      }),
    );
  }

  // Normalize BOM and XML 1.0 line endings
  const withoutBom = rawInput.startsWith('\uFEFF') ? rawInput.slice(1) : rawInput;
  const source = withoutBom.replace(/\r\n?/g, '\n');

  if (source.trim().length === 0) {
    return failResult(
      createDiagnostic({
        id: 'XML-001',
        severity: 'fail',
        category: 'syntax',
        whatFailed: 'XML document is empty',
        expected: 'A non-empty XML document with a valid root element',
        fix: 'Load or paste a UBL 2.1 or CII XML invoice before validating',
        location: { line: 1, column: 1 },
      }),
    );
  }

  if (source.length > limits.maxChars) {
    return failResult(
      createDiagnostic({
        id: 'XML-008',
        severity: 'fail',
        category: 'syntax',
        whatFailed: `XML input length (${source.length} chars) exceeds parser safety limit (${limits.maxChars} chars)`,
        expected: `XML document smaller than ${limits.maxChars} characters`,
        fix: 'Split or reduce oversized attachments/embedded payloads before validating',
        location: { line: 1, column: 1 },
      }),
    );
  }

  const lineIndex = buildLineIndex(source);

  // Check disallowed control characters before parsing
  for (let i = 0; i < source.length; i++) {
    const code = source.charCodeAt(i);
    if (
      (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) ||
      code === 0xfffe ||
      code === 0xffff
    ) {
      const loc = getLineCol(lineIndex, i);
      return failResult(
        createDiagnostic({
          id: 'XML-002',
          severity: 'fail',
          category: 'syntax',
          whatFailed: `Illegal XML control character (0x${code.toString(16).toUpperCase()}) at line ${loc.line}, column ${loc.column}`,
          expected: 'Only valid XML 1.0 characters (tab, LF, CR, and printable Unicode)',
          fix: 'Strip binary or control bytes from the XML source',
          location: loc,
        }),
      );
    }
  }

  const len = source.length;
  let pos = 0;
  let root: XmlElement | null = null;
  let xmlDeclaration: XmlParseResult['xmlDeclaration'] = null;
  let nodeCount = 0;
  let maxDepthReached = 0;

  interface StackEntry {
    element: XmlElement;
    textChunks: string[];
  }
  const stack: StackEntry[] = [];

  function failAt(
    offset: number,
    id: string,
    whatFailed: string,
    expected: string,
    fix: string,
  ): never {
    const loc = getLineCol(lineIndex, Math.min(offset, len));
    throw new XmlSyntaxError(
      createDiagnostic({
        id,
        severity: 'fail',
        category: 'syntax',
        whatFailed,
        expected,
        fix,
        location: loc,
      }),
    );
  }

  const decodeEntities = (raw: string, startOffset: number): string => {
    if (!raw.includes('&')) {
      return raw;
    }
    let out = '';
    let cursor = 0;
    while (cursor < raw.length) {
      const amp = raw.indexOf('&', cursor);
      if (amp === -1) {
        out += raw.slice(cursor);
        break;
      }
      out += raw.slice(cursor, amp);
      const semi = raw.indexOf(';', amp + 1);
      if (semi === -1 || semi - amp > 64) {
        failAt(
          startOffset + amp,
          'XML-005',
          `Unterminated entity reference starting with "&" at line ${getLineCol(lineIndex, startOffset + amp).line}`,
          'Well-formed XML entity reference ending with ";"',
          'Escape literal ampersands as "&amp;"',
        );
      }
      const entity = raw.slice(amp + 1, semi);
      if (entity.startsWith('#x') || entity.startsWith('#X')) {
        if (entity.startsWith('#X')) {
          failAt(
            startOffset + amp,
            'XML-005',
            `Invalid uppercase hex character reference "&${entity};"`,
            'Lowercase hex prefix "&#x..."',
            'Replace "&#X...;" with "&#x...;"',
          );
        }
        const hex = entity.slice(2);
        if (!/^[0-9a-fA-F]+$/.test(hex)) {
          failAt(
            startOffset + amp,
            'XML-005',
            `Invalid hex character reference "&${entity};"`,
            'Valid hexadecimal numeric character reference',
            'Use valid hex digits in "&#x...;"',
          );
        }
        const cp = Number.parseInt(hex, 16);
        if (!isLegalXmlCodePoint(cp)) {
          failAt(
            startOffset + amp,
            'XML-002',
            `Illegal XML code point U+${cp.toString(16).toUpperCase()} in character reference`,
            'Legal XML 1.0 Unicode code point',
            'Remove or replace the invalid character reference',
          );
        }
        out += String.fromCodePoint(cp);
      } else if (entity.startsWith('#')) {
        const dec = entity.slice(1);
        if (!/^[0-9]+$/.test(dec)) {
          failAt(
            startOffset + amp,
            'XML-005',
            `Invalid decimal character reference "&${entity};"`,
            'Valid decimal numeric character reference',
            'Use digits only in "&#...;"',
          );
        }
        const cp = Number.parseInt(dec, 10);
        if (!isLegalXmlCodePoint(cp)) {
          failAt(
            startOffset + amp,
            'XML-002',
            `Illegal XML code point ${cp} in character reference`,
            'Legal XML 1.0 Unicode code point',
            'Remove or replace the invalid character reference',
          );
        }
        out += String.fromCodePoint(cp);
      } else {
        const replacement = PREDEFINED_ENTITIES[entity];
        if (replacement === undefined) {
          failAt(
            startOffset + amp,
            'XML-004',
            `Disallowed or undeclared entity reference "&${entity};" (XXE/entity expansion blocked)`,
            'Only standard XML entities (&amp;, &lt;, &gt;, &quot;, &apos;) or numeric character references',
            'Inline the value directly or replace custom entity references with standard XML characters',
          );
        }
        out += replacement;
      }
      cursor = semi + 1;
    }
    return out;
  };

  const skipWs = () => {
    while (pos < len && isWhitespaceChar(source.charCodeAt(pos))) {
      pos++;
    }
  };

  const readName = (contextLabel: string): string => {
    const start = pos;
    if (pos >= len || !isXmlNameStartChar(source.charCodeAt(pos))) {
      failAt(
        pos,
        'XML-005',
        `Expected valid XML ${contextLabel} name`,
        'A valid XML identifier starting with a letter or underscore',
        'Check XML tag and attribute syntax near the reported position',
      );
    }
    pos++;
    while (pos < len && isXmlNameChar(source.charCodeAt(pos))) {
      pos++;
    }
    return source.slice(start, pos);
  };

  const parseXmlDeclaration = (declBody: string, declOffset: number) => {
    if (declOffset !== 0) {
      failAt(
        declOffset,
        'XML-005',
        'XML declaration "<?xml ...?>" must appear at the very start of the document',
        'XML declaration only at byte 0 (after optional UTF-8 BOM)',
        'Move the <?xml ...?> declaration to line 1, column 1 or remove duplicates',
      );
    }
    const versionMatch = /\bversion\s*=\s*(['"])([^'"]+)\1/.exec(declBody);
    const encodingMatch = /\bencoding\s*=\s*(['"])([^'"]+)\1/.exec(declBody);
    const standaloneMatch = /\bstandalone\s*=\s*(['"])([^'"]+)\1/.exec(declBody);
    if (!versionMatch) {
      failAt(
        declOffset,
        'XML-005',
        'XML declaration is missing required "version" attribute',
        '<?xml version="1.0" ...?>',
        'Add version="1.0" to the XML declaration',
      );
    }
    const version = versionMatch?.[2];
    if (version !== '1.0' && version !== '1.1') {
      failAt(
        declOffset,
        'XML-005',
        `Unsupported XML version "${version ?? ''}"`,
        'XML version "1.0" or "1.1"',
        'Set XML declaration version to "1.0"',
      );
    }
    xmlDeclaration = {
      version,
      ...(encodingMatch?.[2] ? { encoding: encodingMatch[2] } : {}),
      ...(standaloneMatch?.[2] ? { standalone: standaloneMatch[2] } : {}),
    };
  };

  try {
    while (pos < len) {
      const lt = source.indexOf('<', pos);
      if (lt === -1) {
        const trailing = source.slice(pos);
        if (trailing.trim().length > 0) {
          if (stack.length > 0) {
            failAt(
              pos,
              'XML-005',
              `Unexpected trailing text outside closed tags (unclosed <${stack[stack.length - 1]?.element.qname}>)`,
              'Properly closed XML elements',
              'Close all open XML tags',
            );
          }
          failAt(
            pos,
            'XML-006',
            'Unexpected character data outside the root XML element',
            'Only whitespace or comments outside the root element',
            'Remove stray text after the closing root tag',
          );
        }
        break;
      }

      if (lt > pos) {
        const textSegment = source.slice(pos, lt);
        if (textSegment.includes(']]>')) {
          failAt(
            pos + textSegment.indexOf(']]>'),
            'XML-005',
            'Illegal "]]>" sequence in XML text content outside CDATA',
            'Encoded "]]&gt;" outside CDATA sections',
            'Escape ">" as "&gt;" in "]]>"',
          );
        }
        if (stack.length === 0) {
          if (textSegment.trim().length > 0) {
            failAt(
              pos,
              'XML-006',
              'Unexpected character data outside the root XML element',
              'XML content wrapped inside a single root element',
              'Remove stray text before or after the root element',
            );
          }
        } else {
          const decoded = decodeEntities(textSegment, pos);
          stack[stack.length - 1]?.textChunks.push(decoded);
        }
      }

      pos = lt;

      // Comment <!-- ... -->
      if (source.startsWith('<!--', pos)) {
        const closeIdx = source.indexOf('-->', pos + 4);
        if (closeIdx === -1) {
          failAt(
            pos,
            'XML-005',
            'Unterminated XML comment "<!--"',
            'Closing "-->" for XML comment',
            'Close the comment with "-->"',
          );
        }
        const commentBody = source.slice(pos + 4, closeIdx);
        if (commentBody.includes('--') || commentBody.endsWith('-')) {
          failAt(
            pos + 4,
            'XML-005',
            'XML comments must not contain "--" or end with "-" before "-->"',
            'Valid XML comment without nested "--"',
            'Remove "--" from inside the XML comment',
          );
        }
        pos = closeIdx + 3;
        continue;
      }

      // CDATA <![CDATA[ ... ]]>
      if (source.startsWith('<![CDATA[', pos)) {
        if (stack.length === 0) {
          failAt(
            pos,
            'XML-006',
            'CDATA section is not allowed outside the root element',
            'CDATA section inside an element body',
            'Move or remove the CDATA block from the document prolog/epilog',
          );
        }
        const closeIdx = source.indexOf(']]>', pos + 9);
        if (closeIdx === -1) {
          failAt(
            pos,
            'XML-005',
            'Unterminated CDATA section',
            'Closing "]]>" for CDATA section',
            'Close the CDATA block with "]]>"',
          );
        }
        const cdataText = source.slice(pos + 9, closeIdx);
        stack[stack.length - 1]?.textChunks.push(cdataText);
        pos = closeIdx + 3;
        continue;
      }

      // DTD / DOCTYPE / ENTITY / ELEMENT / ATTLIST / NOTATION -> Reject for XXE safety!
      if (source.startsWith('<!', pos)) {
        const head = source.slice(pos, pos + 20).toUpperCase();
        if (
          head.startsWith('<!DOCTYPE') ||
          head.startsWith('<!ENTITY') ||
          head.startsWith('<!ELEMENT') ||
          head.startsWith('<!ATTLIST') ||
          head.startsWith('<!NOTATION')
        ) {
          failAt(
            pos,
            'XML-003',
            'Rejected DOCTYPE/DTD declaration (XXE and entity expansion protection)',
            'Plain XML without <!DOCTYPE>, <!ENTITY>, or DTD declarations',
            'Remove all <!DOCTYPE ...> and <!ENTITY ...> declarations from the XML document',
          );
        }
        failAt(
          pos,
          'XML-005',
          'Unsupported or malformed XML markup declaration "<!..."',
          'Standard XML elements, comments, or CDATA sections',
          'Remove invalid "<!..." declaration',
        );
      }

      // Processing instruction <?...?>
      if (source.startsWith('<?', pos)) {
        const piOffset = pos;
        const closeIdx = source.indexOf('?>', pos + 2);
        if (closeIdx === -1) {
          failAt(
            pos,
            'XML-005',
            'Unterminated processing instruction "<?"',
            'Closing "?>"',
            'Close the processing instruction with "?>"',
          );
        }
        const piContent = source.slice(pos + 2, closeIdx);
        const spaceMatch = /^([^\s]+)/.exec(piContent);
        const target = spaceMatch?.[1] ?? '';
        if (target.length === 0) {
          failAt(
            pos,
            'XML-005',
            'Processing instruction is missing target name',
            'Valid processing instruction target such as <?xml ...?>',
            'Provide a valid target name or remove the empty "<? ?>".',
          );
        }
        if (target.toLowerCase() === 'xml') {
          if (target !== 'xml') {
            failAt(
              piOffset,
              'XML-005',
              `Invalid XML declaration casing "<?${target}"`,
              'Lowercase "<?xml ...?>"',
              'Use lowercase "<?xml"',
            );
          }
          parseXmlDeclaration(piContent.slice(3), piOffset);
        }
        pos = closeIdx + 2;
        continue;
      }

      // Closing tag </tag>
      if (source.startsWith('</', pos)) {
        const closeTagOffset = pos;
        pos += 2;
        const qname = readName('closing tag');
        skipWs();
        if (pos >= len || source[pos] !== '>') {
          failAt(
            pos,
            'XML-005',
            `Expected ">" to close tag </${qname}>`,
            `Closing bracket ">" after </${qname}`,
            `Add ">" to close </${qname}>`,
          );
        }
        pos++; // consume '>'
        const endLoc = getLineCol(lineIndex, pos);

        const top = stack.pop();
        if (!top) {
          failAt(
            closeTagOffset,
            'XML-005',
            `Unexpected closing tag </${qname}> with no matching open element`,
            'Matching opening element before closing tag',
            `Remove the stray </${qname}> or add its opening <${qname}> tag`,
          );
        }
        if (top.element.qname !== qname) {
          failAt(
            closeTagOffset,
            'XML-005',
            `Mismatched closing tag </${qname}> for open element <${top.element.qname}> (opened at line ${top.element.line})`,
            `Closing tag </${top.element.qname}>`,
            `Replace </${qname}> with </${top.element.qname}> or close inner tags first`,
          );
        }
        top.element.text = top.textChunks.join('');
        top.element.endLine = endLoc.line;
        top.element.endColumn = endLoc.column;
        continue;
      }

      // Opening tag <tag ...> or <tag .../>
      const openTagOffset = pos;
      const startLoc = getLineCol(lineIndex, openTagOffset);
      pos++; // consume '<'
      const qname = readName('element');
      const qparts = splitQName(qname);
      if (!qparts) {
        failAt(
          openTagOffset + 1,
          'XML-005',
          `Invalid qualified element name <${qname}>`,
          'Valid XML QName (prefix:localName or localName)',
          'Use at most one colon ":" separating prefix and localName',
        );
      }

      if (stack.length === 0 && root !== null) {
        failAt(
          openTagOffset,
          'XML-006',
          `Multiple root elements found (<${qname}> after <${root.qname}>)`,
          'Exactly one root XML element per document',
          'Wrap or remove the extra top-level element',
        );
      }

      nodeCount++;
      if (nodeCount > limits.maxNodes) {
        failAt(
          openTagOffset,
          'XML-008',
          `XML element count exceeded safety limit (${limits.maxNodes} nodes)`,
          `At most ${limits.maxNodes} XML elements`,
          'Reduce document size or split batch invoices into individual files',
        );
      }

      const nextDepth = stack.length + 1;
      if (nextDepth > limits.maxDepth) {
        failAt(
          openTagOffset,
          'XML-008',
          `XML nesting depth (${nextDepth}) exceeded safety limit (${limits.maxDepth})`,
          `Nesting depth <= ${limits.maxDepth}`,
          'Check for deeply nested or corrupted XML structure',
        );
      }
      if (nextDepth > maxDepthReached) {
        maxDepthReached = nextDepth;
      }

      interface RawAttr {
        qname: string;
        prefix: string;
        localName: string;
        value: string;
        line: number;
        column: number;
        offset: number;
      }
      const rawAttrs: RawAttr[] = [];
      const seenQNames = new Set<string>();
      const parentNs = stack[stack.length - 1]?.element.namespaces ?? {};
      const currentNamespaces: Record<string, string> = { ...parentNs };

      let selfClosing = false;
      while (pos < len) {
        const hadWs = pos < len && isWhitespaceChar(source.charCodeAt(pos));
        skipWs();
        if (pos >= len) {
          failAt(
            openTagOffset,
            'XML-005',
            `Unterminated start tag <${qname}>`,
            '">" or "/>" closing the start tag',
            `Close the <${qname}> start tag`,
          );
        }
        if (source.startsWith('/>', pos)) {
          selfClosing = true;
          pos += 2;
          break;
        }
        if (source[pos] === '>') {
          pos += 1;
          break;
        }
        if (!hadWs && rawAttrs.length > 0) {
          failAt(
            pos,
            'XML-005',
            `Missing whitespace between attributes in <${qname}>`,
            'Whitespace separating XML attributes',
            'Add a space between attributes',
          );
        }
        if (rawAttrs.length >= limits.maxAttributesPerElement) {
          failAt(
            pos,
            'XML-008',
            `Attribute count on <${qname}> exceeded safety limit (${limits.maxAttributesPerElement})`,
            `At most ${limits.maxAttributesPerElement} attributes per element`,
            'Remove excessive attributes from the element',
          );
        }

        const attrOffset = pos;
        const attrLoc = getLineCol(lineIndex, attrOffset);
        const attrName = readName('attribute');
        const attrParts = splitQName(attrName);
        if (!attrParts) {
          failAt(
            attrOffset,
            'XML-005',
            `Invalid qualified attribute name "${attrName}" on <${qname}>`,
            'Valid attribute name (localName or prefix:localName)',
            'Fix the attribute name syntax',
          );
        }
        if (seenQNames.has(attrName)) {
          failAt(
            attrOffset,
            'XML-005',
            `Duplicate attribute "${attrName}" on element <${qname}>`,
            'Unique attribute names per element',
            `Remove the duplicate "${attrName}" attribute`,
          );
        }
        seenQNames.add(attrName);

        skipWs();
        if (pos >= len || source[pos] !== '=') {
          failAt(
            pos,
            'XML-005',
            `Expected "=" after attribute "${attrName}" on <${qname}>`,
            `${attrName}="..."`,
            'Provide an "=" and quoted attribute value',
          );
        }
        pos++; // consume '='
        skipWs();
        if (pos >= len || (source[pos] !== '"' && source[pos] !== "'")) {
          failAt(
            pos,
            'XML-005',
            `Expected quoted value for attribute "${attrName}" on <${qname}>`,
            'Single-quoted or double-quoted attribute value',
            'Wrap the attribute value in quotes',
          );
        }
        const quote = source[pos] as '"' | "'";
        pos++; // consume opening quote
        const valStart = pos;
        const closeQuote = source.indexOf(quote, valStart);
        if (closeQuote === -1) {
          failAt(
            valStart - 1,
            'XML-005',
            `Unterminated attribute value for "${attrName}" on <${qname}>`,
            `Closing quote (${quote})`,
            `Close the attribute value with ${quote}`,
          );
        }
        const rawVal = source.slice(valStart, closeQuote);
        if (rawVal.includes('<')) {
          failAt(
            valStart + rawVal.indexOf('<'),
            'XML-005',
            `Unescaped "<" inside attribute "${attrName}" value`,
            'Escaped "&lt;" inside XML attribute values',
            'Replace "<" with "&lt;" inside attribute values',
          );
        }
        const decodedVal = decodeEntities(rawVal, valStart);
        pos = closeQuote + 1;

        if (attrName === 'xmlns') {
          currentNamespaces[''] = decodedVal;
        } else if (attrParts.prefix === 'xmlns') {
          if (decodedVal.length === 0) {
            failAt(
              valStart,
              'XML-007',
              `Empty namespace URI in xmlns:${attrParts.localName} declaration (XML Namespaces 1.0 forbids unbinding prefixes)`,
              'Non-empty URI for prefixed xmlns declaration',
              `Provide a valid namespace URI for xmlns:${attrParts.localName}`,
            );
          }
          currentNamespaces[attrParts.localName] = decodedVal;
        }

        rawAttrs.push({
          qname: attrName,
          prefix: attrParts.prefix,
          localName: attrParts.localName,
          value: decodedVal,
          line: attrLoc.line,
          column: attrLoc.column,
          offset: attrOffset,
        });
      }

      // Resolve element namespace
      let elementNamespaceURI = '';
      if (qparts.prefix === '') {
        elementNamespaceURI = currentNamespaces[''] ?? '';
      } else if (qparts.prefix === 'xml') {
        elementNamespaceURI = XML_NAMESPACE_URI;
      } else {
        const bound = currentNamespaces[qparts.prefix];
        if (!bound) {
          failAt(
            openTagOffset + 1,
            'XML-007',
            `Unbound XML namespace prefix "${qparts.prefix}" on element <${qname}>`,
            `An xmlns:${qparts.prefix}="..." declaration in scope`,
            `Declare xmlns:${qparts.prefix}="..." on <${qname}> or an ancestor element`,
          );
        }
        elementNamespaceURI = bound;
      }

      // Resolve attribute namespaces & verify no expanded duplicates
      const attributes: XmlAttribute[] = [];
      const seenExpandedAttrs = new Set<string>();
      for (const attr of rawAttrs) {
        let attrNs = '';
        if (attr.qname === 'xmlns' || attr.prefix === 'xmlns') {
          attrNs = XMLNS_NAMESPACE_URI;
        } else if (attr.prefix === 'xml') {
          attrNs = XML_NAMESPACE_URI;
        } else if (attr.prefix !== '') {
          const bound = currentNamespaces[attr.prefix];
          if (!bound) {
            failAt(
              attr.offset,
              'XML-007',
              `Unbound XML namespace prefix "${attr.prefix}" on attribute "${attr.qname}"`,
              `An xmlns:${attr.prefix}="..." declaration in scope`,
              `Declare xmlns:${attr.prefix}="..." on <${qname}> or an ancestor element`,
            );
          }
          attrNs = bound;
        }

        const expandedKey = `${attrNs}|${attr.localName}`;
        if (seenExpandedAttrs.has(expandedKey)) {
          failAt(
            attr.offset,
            'XML-005',
            `Duplicate expanded attribute "{${attrNs}}${attr.localName}" on <${qname}>`,
            'Distinct expanded attribute names per element',
            `Remove the duplicate attribute resolving to ${attr.localName}`,
          );
        }
        seenExpandedAttrs.add(expandedKey);

        attributes.push({
          qname: attr.qname,
          prefix: attr.prefix,
          localName: attr.localName,
          namespaceURI: attrNs,
          value: attr.value,
          line: attr.line,
          column: attr.column,
        });
      }

      const endLoc = getLineCol(lineIndex, pos);
      const element: XmlElement = {
        qname,
        prefix: qparts.prefix,
        localName: qparts.localName,
        namespaceURI: elementNamespaceURI,
        attributes,
        namespaces: currentNamespaces,
        children: [],
        text: '',
        line: startLoc.line,
        column: startLoc.column,
        endLine: endLoc.line,
        endColumn: endLoc.column,
      };

      const parentEntry = stack[stack.length - 1];
      if (parentEntry) {
        parentEntry.element.children.push(element);
      } else {
        root = element;
      }

      if (!selfClosing) {
        stack.push({ element, textChunks: [] });
      }
    }

    if (stack.length > 0) {
      const unclosed = stack[stack.length - 1]?.element;
      if (unclosed) {
        failAt(
          len,
          'XML-005',
          `Unclosed XML element <${unclosed.qname}> opened at line ${unclosed.line}, column ${unclosed.column}`,
          `Closing tag </${unclosed.qname}> before end of file`,
          `Add </${unclosed.qname}> to close the element`,
        );
      }
    }

    if (!root) {
      return failResult(
        createDiagnostic({
          id: 'XML-001',
          severity: 'fail',
          category: 'syntax',
          whatFailed: 'No root XML element found in document',
          expected: 'A single root element such as <Invoice> or <CrossIndustryInvoice>',
          fix: 'Provide a complete XML document with a root element',
          location: { line: 1, column: 1 },
        }),
      );
    }

    return {
      ok: true,
      root,
      diagnostics: [],
      xmlDeclaration,
      nodeCount,
      maxDepthReached,
    };
  } catch (err) {
    if (err instanceof XmlSyntaxError) {
      return failResult(err.diagnostic);
    }
    throw err;
  }
}

export function findChild(
  parent: XmlElement | null | undefined,
  localName: string,
  namespaceURI?: string,
): XmlElement | undefined {
  if (!parent) {
    return undefined;
  }
  return parent.children.find(
    (child) =>
      child.localName === localName &&
      (namespaceURI === undefined || child.namespaceURI === namespaceURI),
  );
}

export function findChildren(
  parent: XmlElement | null | undefined,
  localName: string,
  namespaceURI?: string,
): XmlElement[] {
  if (!parent) {
    return [];
  }
  return parent.children.filter(
    (child) =>
      child.localName === localName &&
      (namespaceURI === undefined || child.namespaceURI === namespaceURI),
  );
}

export function findPath(
  root: XmlElement | null | undefined,
  path: readonly string[],
): XmlElement | undefined {
  let current: XmlElement | undefined = root ?? undefined;
  for (const segment of path) {
    current = findChild(current, segment);
    if (!current) {
      return undefined;
    }
  }
  return current;
}

export function getChildText(
  parent: XmlElement | null | undefined,
  localName: string,
  namespaceURI?: string,
): string | undefined {
  const child = findChild(parent, localName, namespaceURI);
  if (!child) {
    return undefined;
  }
  return child.text.trim();
}

export function getPathText(
  root: XmlElement | null | undefined,
  path: readonly string[],
): string | undefined {
  const el = findPath(root, path);
  if (!el) {
    return undefined;
  }
  return el.text.trim();
}

export function getAttr(
  el: XmlElement | null | undefined,
  localName: string,
): string | undefined {
  if (!el) {
    return undefined;
  }
  return el.attributes.find((attr) => attr.localName === localName)?.value;
}
