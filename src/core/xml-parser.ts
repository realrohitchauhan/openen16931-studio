import { createDiagnostic, type Diagnostic } from './diagnostics.ts'

export const EN16931_NAMESPACES = {
  ublInvoice: 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
  ublCreditNote: 'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2',
  ublCommonBasic: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
  ublCommonAggregate: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
  ciiCrossIndustryInvoice: 'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100',
  ciiReusableAggregate:
    'urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100',
  ciiQualifiedDataType: 'urn:un:unece:uncefact:data:standard:QualifiedDataType:100',
  ciiUnqualifiedDataType: 'urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100',
} as const

export const EN16931_CUSTOMIZATION_PREFIX = 'urn:cen.eu:en16931:2017'

export const DEFAULT_MAX_DEPTH = 128
export const DEFAULT_MAX_NODES = 100_000
export const DEFAULT_MAX_ATTRIBUTES = 128

export type InvoiceSyntax = 'UBL-2.1' | 'CII'
export type InvoiceFormat = 'ubl-invoice' | 'ubl-credit-note' | 'cii'
export type DocumentKind = 'Invoice' | 'CreditNote'

export interface XmlNode {
  readonly name: string
  readonly prefix: string | null
  readonly localName: string
  readonly namespaceUri: string | null
  readonly attributes: Readonly<Record<string, string>>
  readonly text: string
  readonly children: readonly XmlNode[]
  readonly line: number
  readonly column: number
}

export interface DetectedFormat {
  readonly syntax: InvoiceSyntax
  readonly format: InvoiceFormat
  readonly documentKind: DocumentKind
  readonly rootLocalName: string
  readonly rootNamespace: string | null
  readonly customizationId: string | null
  readonly profileId: string | null
  readonly isEn16931Profile: boolean
  readonly typeCode: string | null
  readonly xmlEncoding: string | null
}

export interface ParseXmlOptions {
  readonly maxDepth?: number
  readonly maxNodes?: number
  readonly maxAttributes?: number
}

export type ParseInvoiceXmlResult =
  | {
      readonly ok: true
      readonly format: DetectedFormat
      readonly root: XmlNode
      readonly diagnostics: readonly Diagnostic[]
    }
  | {
      readonly ok: false
      readonly format: null
      readonly root: null
      readonly diagnostics: readonly Diagnostic[]
    }

interface MutableXmlNode {
  name: string
  prefix: string | null
  localName: string
  namespaceUri: string | null
  attributes: Record<string, string>
  textParts: string[]
  children: XmlNode[]
  line: number
  column: number
  namespaces: Map<string, string>
}

class XmlParseAbort extends Error {
  readonly diagnostic: Diagnostic

  constructor(diagnostic: Diagnostic) {
    super(diagnostic.message)
    this.name = 'XmlParseAbort'
    this.diagnostic = diagnostic
  }
}

const PREDEFINED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

const NAME_START_RE = /^[\p{L}_:]/u
const NAME_CHAR_RE = /^[\p{L}\p{N}\p{M}._:\-\u00B7]/u

const CII_CREDIT_NOTE_TYPE_CODES = new Set(['381', '261', '296', '396', '501'])

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r'
}

function isValidXmlCodePoint(codePoint: number): boolean {
  return (
    codePoint === 0x9 ||
    codePoint === 0xa ||
    codePoint === 0xd ||
    (codePoint >= 0x20 && codePoint <= 0xd7ff) ||
    (codePoint >= 0xe000 && codePoint <= 0xfffd) ||
    (codePoint >= 0x10000 && codePoint <= 0x10ffff)
  )
}

function splitQName(name: string): { prefix: string | null; localName: string } | null {
  const firstColon = name.indexOf(':')
  if (firstColon === -1) {
    return { prefix: null, localName: name }
  }
  const secondColon = name.indexOf(':', firstColon + 1)
  if (firstColon === 0 || firstColon === name.length - 1 || secondColon !== -1) {
    return null
  }
  return {
    prefix: name.slice(0, firstColon),
    localName: name.slice(firstColon + 1),
  }
}

class SafeXmlReader {
  private readonly src: string
  private readonly maxDepth: number
  private readonly maxNodes: number
  private readonly maxAttributes: number
  private pos = 0
  private line = 1
  private column = 1
  private nodeCount = 0
  xmlEncoding: string | null = null

  constructor(src: string, options?: ParseXmlOptions) {
    this.src = src
    this.maxDepth = options?.maxDepth ?? DEFAULT_MAX_DEPTH
    this.maxNodes = options?.maxNodes ?? DEFAULT_MAX_NODES
    this.maxAttributes = options?.maxAttributes ?? DEFAULT_MAX_ATTRIBUTES
  }

  parse(): XmlNode {
    if (this.src.charCodeAt(0) === 0xfeff) {
      this.pos = 1
    }

    this.skipWhitespace()
    if (this.pos >= this.src.length) {
      this.abort(
        'XML-001',
        'Input XML document is empty',
        'A non-empty UTF-8 XML document containing an EN 16931 invoice',
        'Load or paste a complete UBL 2.1 or CII XML invoice file',
      )
    }

    if (this.startsWith('<?xml') && this.isXmlDeclBoundary(this.pos + 5)) {
      this.parseXmlDeclaration()
    }

    this.parseMisc()

    if (this.pos >= this.src.length) {
      this.abort(
        'XML-005',
        'XML document contains no root element',
        'A single root element (<Invoice>, <CreditNote>, or <CrossIndustryInvoice>)',
        'Provide a complete XML invoice document with a valid root element',
      )
    }

    const root = this.parseElement(null, 1)

    this.parseMisc()

    if (this.pos < this.src.length) {
      this.abort(
        'XML-005',
        'Unexpected content found after closing root element',
        'Only whitespace or XML comments after the single root element',
        'Remove extra root elements or trailing text after the closing invoice tag',
      )
    }

    return root
  }

  private abort(ruleId: string, whatFailed: string, expected: string, fix: string): never {
    throw new XmlParseAbort(
      createDiagnostic({
        ruleId,
        severity: 'error',
        whatFailed,
        expected,
        fix,
        line: this.line,
        column: this.column,
      }),
    )
  }

  private abortAt(
    line: number,
    column: number,
    ruleId: string,
    whatFailed: string,
    expected: string,
    fix: string,
  ): never {
    throw new XmlParseAbort(
      createDiagnostic({
        ruleId,
        severity: 'error',
        whatFailed,
        expected,
        fix,
        line,
        column,
      }),
    )
  }

  private startsWith(token: string): boolean {
    return this.src.startsWith(token, this.pos)
  }

  private isXmlDeclBoundary(index: number): boolean {
    const next = this.src[index]
    return next === undefined || isWhitespace(next) || next === '?'
  }

  private peek(): string | undefined {
    return this.src[this.pos]
  }

  private advance(count = 1): void {
    for (let i = 0; i < count && this.pos < this.src.length; i += 1) {
      const ch = this.src[this.pos]
      this.pos += 1
      if (ch === '\r') {
        if (this.src[this.pos] === '\n') {
          this.pos += 1
        }
        this.line += 1
        this.column = 1
      } else if (ch === '\n') {
        this.line += 1
        this.column = 1
      } else {
        this.column += 1
      }
    }
  }

  private skipWhitespace(): void {
    while (this.pos < this.src.length) {
      const ch = this.src[this.pos]
      if (ch !== undefined && isWhitespace(ch)) {
        this.advance(1)
      } else {
        break
      }
    }
  }

  private parseXmlDeclaration(): void {
    const startLine = this.line
    const startCol = this.column
    this.advance(5) // <?xml
    const endIdx = this.src.indexOf('?>', this.pos)
    if (endIdx === -1) {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        'Unclosed XML declaration',
        'An XML declaration terminated by ?>',
        'Close the declaration header with ?>',
      )
    }

    const body = this.src.slice(this.pos, endIdx)
    const encodingMatch = /\bencoding\s*=\s*(?:"([^"]+)"|'([^']+)')/.exec(body)
    if (encodingMatch) {
      this.xmlEncoding = encodingMatch[1] ?? encodingMatch[2] ?? null
    }

    const versionMatch = /\bversion\s*=\s*(?:"([^"]+)"|'([^']+)')/.exec(body)
    if (!versionMatch) {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        'XML declaration is missing the version attribute',
        'version="1.0" inside the <?xml ...?> declaration',
        'Add version="1.0" to the XML declaration header',
      )
    }

    this.advance(endIdx - this.pos + 2)
  }

  private parseMisc(): void {
    while (this.pos < this.src.length) {
      this.skipWhitespace()
      if (this.pos >= this.src.length) {
        break
      }
      if (this.startsWith('<!--')) {
        this.parseComment()
      } else if (this.startsWith('<?')) {
        this.parseProcessingInstruction()
      } else if (this.startsWith('<!')) {
        this.rejectMarkupDeclaration()
      } else {
        break
      }
    }
  }

  private rejectMarkupDeclaration(): never {
    const startLine = this.line
    const startCol = this.column
    const preview = this.src.slice(this.pos, this.pos + 32)
    const upper = preview.toUpperCase()

    if (upper.startsWith('<!ENTITY')) {
      this.abortAt(
        startLine,
        startCol,
        'XML-003',
        'Forbidden XML ENTITY declaration detected (XXE risk)',
        'Self-contained invoice XML without custom or external entity declarations',
        'Remove all <!ENTITY ...> declarations and replace entities with literal text',
      )
    }

    if (upper.startsWith('<!DOCTYPE')) {
      this.abortAt(
        startLine,
        startCol,
        'XML-002',
        'Forbidden DOCTYPE declaration detected (XXE risk)',
        'EN 16931 invoice XML without DTD or DOCTYPE declarations',
        'Remove the <!DOCTYPE ...> declaration before validating the invoice',
      )
    }

    this.abortAt(
      startLine,
      startCol,
      'XML-002',
      'Forbidden DTD markup declaration detected',
      'Plain XML invoice content without <!DOCTYPE>, <!ENTITY>, or DTD declarations',
      'Remove DTD markup declarations from the XML document',
    )
  }

  private parseComment(): void {
    const startLine = this.line
    const startCol = this.column
    this.advance(4) // <!--
    const endIdx = this.src.indexOf('-->', this.pos)
    if (endIdx === -1) {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        'Unclosed XML comment',
        'A comment terminated by -->',
        'Close the XML comment with -->',
      )
    }
    const body = this.src.slice(this.pos, endIdx)
    if (body.includes('--')) {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        'XML comment contains forbidden "--" sequence',
        'Comment text without double hyphens ("--")',
        'Remove or separate "--" inside the XML comment',
      )
    }
    this.advance(endIdx - this.pos + 3)
  }

  private parseProcessingInstruction(): void {
    const startLine = this.line
    const startCol = this.column
    if (this.startsWith('<?xml') && this.isXmlDeclBoundary(this.pos + 5)) {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        'XML declaration <?xml ...?> appears after document start',
        'At most one <?xml ...?> declaration at the very beginning of the file',
        'Move or remove the duplicate <?xml ...?> declaration',
      )
    }
    this.advance(2) // <?
    const endIdx = this.src.indexOf('?>', this.pos)
    if (endIdx === -1) {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        'Unclosed processing instruction',
        'A processing instruction terminated by ?>',
        'Close the processing instruction with ?>',
      )
    }
    this.advance(endIdx - this.pos + 2)
  }

  private parseCdata(): string {
    const startLine = this.line
    const startCol = this.column
    this.advance(9) // <![CDATA[
    const endIdx = this.src.indexOf(']]>', this.pos)
    if (endIdx === -1) {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        'Unclosed CDATA section',
        'A CDATA section terminated by ]]>',
        'Close the <![CDATA[... section with ]]>',
      )
    }
    const content = this.src.slice(this.pos, endIdx)
    this.advance(endIdx - this.pos + 3)
    return content
  }

  private parseName(): string {
    const startLine = this.line
    const startCol = this.column
    const start = this.pos
    if (start >= this.src.length || !NAME_START_RE.test(this.src.slice(start, start + 2))) {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        'Invalid or missing XML tag or attribute name',
        'A valid XML identifier starting with a letter or underscore',
        'Fix the malformed element or attribute name at the indicated line',
      )
    }
    this.advance(1)
    while (this.pos < this.src.length && NAME_CHAR_RE.test(this.src.slice(this.pos, this.pos + 2))) {
      this.advance(1)
    }
    return this.src.slice(start, this.pos)
  }

  private decodeEntities(raw: string, startLine: number, startCol: number): string {
    if (!raw.includes('&')) {
      return raw
    }

    let result = ''
    let cursor = 0
    while (cursor < raw.length) {
      const ampIdx = raw.indexOf('&', cursor)
      if (ampIdx === -1) {
        result += raw.slice(cursor)
        break
      }
      result += raw.slice(cursor, ampIdx)

      const semiIdx = raw.indexOf(';', ampIdx + 1)
      if (semiIdx === -1) {
        this.abortAt(
          startLine,
          startCol,
          'XML-005',
          'Unescaped "&" character in XML text or attribute',
          'Entity reference terminated by ";" (such as &amp;)',
          'Replace bare "&" with "&amp;"',
        )
      }

      const entity = raw.slice(ampIdx + 1, semiIdx)
      if (entity.startsWith('#x') || entity.startsWith('#X')) {
        const hex = entity.slice(2)
        if (!/^[0-9a-fA-F]+$/.test(hex)) {
          this.abortAt(
            startLine,
            startCol,
            'XML-004',
            `Invalid hexadecimal character reference "&${entity};"`,
            'A valid hexadecimal Unicode code point (for example &#x20AC;)',
            'Correct or remove the malformed character reference',
          )
        }
        const cp = Number.parseInt(hex, 16)
        if (!isValidXmlCodePoint(cp)) {
          this.abortAt(
            startLine,
            startCol,
            'XML-004',
            `Disallowed XML code point "&${entity};"`,
            'A valid XML 1.0 character reference',
            'Remove control or out-of-range character references',
          )
        }
        result += String.fromCodePoint(cp)
      } else if (entity.startsWith('#')) {
        const dec = entity.slice(1)
        if (!/^[0-9]+$/.test(dec)) {
          this.abortAt(
            startLine,
            startCol,
            'XML-004',
            `Invalid numeric character reference "&${entity};"`,
            'A valid decimal Unicode code point (for example &#8364;)',
            'Correct or remove the malformed character reference',
          )
        }
        const cp = Number.parseInt(dec, 10)
        if (!isValidXmlCodePoint(cp)) {
          this.abortAt(
            startLine,
            startCol,
            'XML-004',
            `Disallowed XML code point "&${entity};"`,
            'A valid XML 1.0 character reference',
            'Remove control or out-of-range character references',
          )
        }
        result += String.fromCodePoint(cp)
      } else {
        const predefined = PREDEFINED_ENTITIES[entity]
        if (predefined === undefined) {
          this.abortAt(
            startLine,
            startCol,
            'XML-004',
            `Forbidden or unknown XML entity reference "&${entity};" (entity expansion blocked)`,
            'Only predefined XML entities (&amp;, &lt;, &gt;, &quot;, &apos;) or numeric references',
            'Replace custom entity references with literal UTF-8 text',
          )
        }
        result += predefined
      }

      cursor = semiIdx + 1
    }

    return result
  }

  private parseAttributeValue(): string {
    const quote = this.peek()
    if (quote !== '"' && quote !== "'") {
      this.abort(
        'XML-005',
        'Attribute value is not quoted',
        'Attribute value wrapped in single or double quotes',
        'Wrap the attribute value in "..." or \'...\'',
      )
    }

    const startLine = this.line
    const startCol = this.column
    this.advance(1)
    const start = this.pos

    while (this.pos < this.src.length) {
      const ch = this.src[this.pos]
      if (ch === quote) {
        const raw = this.src.slice(start, this.pos)
        this.advance(1)
        return this.decodeEntities(raw, startLine, startCol)
      }
      if (ch === '<') {
        this.abort(
          'XML-005',
          'Unescaped "<" character inside attribute value',
          'Attribute value using &lt; instead of raw "<"',
          'Replace "<" inside attribute values with "&lt;"',
        )
      }
      this.advance(1)
    }

    this.abortAt(
      startLine,
      startCol,
      'XML-005',
      'Unclosed attribute value quote',
      `Attribute value terminated by ${quote}`,
      `Add the missing closing ${quote} quote`,
    )
  }

  private parseElement(parentNamespaces: Map<string, string> | null, depth: number): XmlNode {
    if (depth > this.maxDepth) {
      this.abort(
        'XML-006',
        `XML nesting depth exceeds safety limit of ${this.maxDepth}`,
        `Document nesting depth of ${this.maxDepth} or fewer levels`,
        'Flatten deeply nested XML structures before validating',
      )
    }

    this.nodeCount += 1
    if (this.nodeCount > this.maxNodes) {
      this.abort(
        'XML-006',
        `XML element count exceeds safety limit of ${this.maxNodes}`,
        `Document with ${this.maxNodes} or fewer XML elements`,
        'Split or reduce the invoice XML file size before parsing in browser',
      )
    }

    const startLine = this.line
    const startCol = this.column
    if (this.peek() !== '<') {
      this.abort(
        'XML-005',
        'Expected start of XML element "<"',
        'A well-formed opening element tag',
        'Check XML syntax and ensure tags begin with "<"',
      )
    }

    this.advance(1) // <
    if (this.startsWith('!')) {
      this.rejectMarkupDeclaration()
    }
    if (this.peek() === '/') {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        'Unexpected closing tag with no matching opening tag',
        'A properly nested opening and closing element pair',
        'Remove the stray closing tag or restore its opening tag',
      )
    }

    const name = this.parseName()
    const qname = splitQName(name)
    if (!qname) {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        `Invalid qualified element name "${name}"`,
        'An element name in the form "localName" or "prefix:localName"',
        'Fix the colon usage in the element tag name',
      )
    }

    const namespaces = new Map<string, string>(parentNamespaces ?? [])
    const attributes: Record<string, string> = {}
    let attrCount = 0

    while (this.pos < this.src.length) {
      const hadWs = this.pos < this.src.length && isWhitespace(this.src[this.pos] ?? '')
      this.skipWhitespace()

      if (this.startsWith('/>') || this.peek() === '>') {
        break
      }

      if (!hadWs && attrCount > 0) {
        this.abort(
          'XML-005',
          `Missing whitespace before attribute on <${name}>`,
          'Attributes separated by whitespace',
          'Insert a space between consecutive attributes',
        )
      }

      attrCount += 1
      if (attrCount > this.maxAttributes) {
        this.abort(
          'XML-006',
          `Attribute count on <${name}> exceeds safety limit of ${this.maxAttributes}`,
          `${this.maxAttributes} or fewer attributes per element`,
          'Remove unnecessary attributes from the element',
        )
      }

      const attrLine = this.line
      const attrCol = this.column
      const attrName = this.parseName()
      if (Object.prototype.hasOwnProperty.call(attributes, attrName)) {
        this.abortAt(
          attrLine,
          attrCol,
          'XML-005',
          `Duplicate attribute "${attrName}" on element <${name}>`,
          'Each attribute name declared at most once per element',
          `Remove the duplicate "${attrName}" attribute on <${name}>`,
        )
      }

      this.skipWhitespace()
      if (this.peek() !== '=') {
        this.abort(
          'XML-005',
          `Missing "=" after attribute "${attrName}" on <${name}>`,
          'Attribute syntax in the form name="value"',
          `Add ="value" after "${attrName}"`,
        )
      }
      this.advance(1) // =
      this.skipWhitespace()
      const attrValue = this.parseAttributeValue()
      attributes[attrName] = attrValue

      if (attrName === 'xmlns') {
        namespaces.set('', attrValue)
      } else if (attrName.startsWith('xmlns:')) {
        const nsPrefix = attrName.slice(6)
        if (!nsPrefix || nsPrefix.includes(':')) {
          this.abortAt(
            attrLine,
            attrCol,
            'XML-005',
            `Invalid namespace declaration "${attrName}"`,
            'Namespace prefix declaration in the form xmlns:prefix="uri"',
            'Provide a valid prefix after "xmlns:"',
          )
        }
        namespaces.set(nsPrefix, attrValue)
      }
    }

    const resolvedNs = qname.prefix === null ? (namespaces.get('') ?? null) : (namespaces.get(qname.prefix) ?? null)
    if (qname.prefix !== null && qname.prefix !== 'xml' && resolvedNs === null) {
      this.abortAt(
        startLine,
        startCol,
        'XML-009',
        `Unbound namespace prefix "${qname.prefix}" on element <${name}>`,
        `An in-scope xmlns:${qname.prefix}="..." declaration`,
        `Declare xmlns:${qname.prefix} on <${name}> or the root element`,
      )
    }

    for (const attrName of Object.keys(attributes)) {
      if (attrName === 'xmlns' || attrName.startsWith('xmlns:')) {
        continue
      }
      const attrQName = splitQName(attrName)
      if (!attrQName) {
        this.abortAt(
          startLine,
          startCol,
          'XML-005',
          `Invalid qualified attribute name "${attrName}" on <${name}>`,
          'An attribute name in the form "name" or "prefix:name"',
          `Fix the colon usage in attribute "${attrName}"`,
        )
      }
      if (
        attrQName.prefix !== null &&
        attrQName.prefix !== 'xml' &&
        !namespaces.has(attrQName.prefix)
      ) {
        this.abortAt(
          startLine,
          startCol,
          'XML-009',
          `Unbound namespace prefix "${attrQName.prefix}" on attribute "${attrName}"`,
          `An in-scope xmlns:${attrQName.prefix}="..." declaration`,
          `Declare xmlns:${attrQName.prefix} on <${name}> or an ancestor element`,
        )
      }
    }

    const node: MutableXmlNode = {
      name,
      prefix: qname.prefix,
      localName: qname.localName,
      namespaceUri: resolvedNs,
      attributes,
      textParts: [],
      children: [],
      line: startLine,
      column: startCol,
      namespaces,
    }

    if (this.startsWith('/>')) {
      this.advance(2)
      return finalizeNode(node)
    }

    if (this.peek() !== '>') {
      this.abortAt(
        startLine,
        startCol,
        'XML-005',
        `Unclosed opening tag <${name}>`,
        'Opening tag terminated by ">" or "/>"',
        `Close the opening tag for <${name}> with ">"`,
      )
    }
    this.advance(1) // >

    while (this.pos < this.src.length) {
      if (this.startsWith('</')) {
        const closeLine = this.line
        const closeCol = this.column
        this.advance(2) // </
        const closeName = this.parseName()
        this.skipWhitespace()
        if (this.peek() !== '>') {
          this.abortAt(
            closeLine,
            closeCol,
            'XML-005',
            `Malformed closing tag </${closeName}>`,
            `Closing tag formatted as </${name}>`,
            `Terminate </${closeName}> with ">"`,
          )
        }
        this.advance(1) // >
        if (closeName !== name) {
          this.abortAt(
            closeLine,
            closeCol,
            'XML-005',
            `Mismatched closing tag </${closeName}> for opening tag <${name}> (opened at line ${startLine})`,
            `Closing tag </${name}>`,
            `Replace </${closeName}> with </${name}> or close inner elements first`,
          )
        }
        return finalizeNode(node)
      }

      if (this.startsWith('<!--')) {
        this.parseComment()
      } else if (this.startsWith('<![CDATA[')) {
        node.textParts.push(this.parseCdata())
      } else if (this.startsWith('<?')) {
        this.parseProcessingInstruction()
      } else if (this.startsWith('<!')) {
        this.rejectMarkupDeclaration()
      } else if (this.peek() === '<') {
        node.children.push(this.parseElement(namespaces, depth + 1))
      } else {
        const textLine = this.line
        const textCol = this.column
        const textStart = this.pos
        while (this.pos < this.src.length && this.src[this.pos] !== '<') {
          this.advance(1)
        }
        const rawText = this.src.slice(textStart, this.pos)
        if (rawText.includes(']]>')) {
          this.abortAt(
            textLine,
            textCol,
            'XML-005',
            'Unexpected "]]>" sequence in XML character data',
            'Literal text without unescaped CDATA terminator "]]>"',
            'Replace "]]>" with "]]&gt;"',
          )
        }
        node.textParts.push(this.decodeEntities(rawText, textLine, textCol))
      }
    }

    this.abortAt(
      startLine,
      startCol,
      'XML-005',
      `Unclosed element <${name}>`,
      `Matching closing tag </${name}> before end of document`,
      `Add </${name}> to close the element`,
    )
  }
}

function finalizeNode(node: MutableXmlNode): XmlNode {
  return {
    name: node.name,
    prefix: node.prefix,
    localName: node.localName,
    namespaceUri: node.namespaceUri,
    attributes: node.attributes,
    text: node.textParts.join('').trim(),
    children: node.children,
    line: node.line,
    column: node.column,
  }
}

export function findChild(
  node: XmlNode,
  localName: string,
  namespaceUri?: string,
): XmlNode | null {
  for (const child of node.children) {
    if (child.localName === localName && (!namespaceUri || child.namespaceUri === namespaceUri)) {
      return child
    }
  }
  return null
}

export function findChildren(
  node: XmlNode,
  localName: string,
  namespaceUri?: string,
): XmlNode[] {
  return node.children.filter(
    (child) =>
      child.localName === localName && (!namespaceUri || child.namespaceUri === namespaceUri),
  )
}

export function findPath(node: XmlNode, localNames: readonly string[]): XmlNode | null {
  let current: XmlNode | null = node
  for (const name of localNames) {
    if (!current) {
      return null
    }
    current = findChild(current, name)
  }
  return current
}

export function getChildText(node: XmlNode, localName: string): string | null {
  const child = findChild(node, localName)
  if (!child) {
    return null
  }
  return child.text
}

export function getPathText(node: XmlNode, localNames: readonly string[]): string | null {
  const target = findPath(node, localNames)
  if (!target) {
    return null
  }
  return target.text
}

type FormatDetectionResult =
  | { readonly ok: true; readonly format: DetectedFormat; readonly warnings: readonly Diagnostic[] }
  | { readonly ok: false; readonly diagnostic: Diagnostic }

export function detectInvoiceFormat(
  root: XmlNode,
  xmlEncoding: string | null = null,
): FormatDetectionResult {
  const warnings: Diagnostic[] = []

  if (root.localName === 'Invoice') {
    if (root.namespaceUri !== EN16931_NAMESPACES.ublInvoice) {
      return {
        ok: false,
        diagnostic: createDiagnostic({
          ruleId: 'XML-008',
          severity: 'error',
          whatFailed: `Invalid namespace "${root.namespaceUri ?? '(none)'}" on root <${root.name}>`,
          expected: `UBL 2.1 Invoice namespace "${EN16931_NAMESPACES.ublInvoice}"`,
          fix: `Set xmlns="${EN16931_NAMESPACES.ublInvoice}" on the root <${root.name}> element`,
          line: root.line,
          column: root.column,
          path: `/${root.localName}`,
        }),
      }
    }

    const customizationId = getChildText(root, 'CustomizationID')
    const profileId = getChildText(root, 'ProfileID')
    const typeCode = getChildText(root, 'InvoiceTypeCode')
    const isEn16931Profile = Boolean(
      customizationId && customizationId.startsWith(EN16931_CUSTOMIZATION_PREFIX),
    )

    if (!isEn16931Profile) {
      warnings.push(
        createDiagnostic({
          ruleId: 'EN16931-PROF-001',
          severity: 'warning',
          whatFailed: customizationId
            ? `CustomizationID "${customizationId}" does not match EN 16931 core prefix`
            : 'Missing CustomizationID (BT-24) on UBL 2.1 Invoice',
          expected: `CustomizationID starting with "${EN16931_CUSTOMIZATION_PREFIX}"`,
          fix: 'Set <cbc:CustomizationID> to the EN 16931 specification identifier for your profile',
          line: root.line,
          column: root.column,
          path: '/Invoice/CustomizationID',
        }),
      )
    }

    return {
      ok: true,
      format: {
        syntax: 'UBL-2.1',
        format: 'ubl-invoice',
        documentKind: 'Invoice',
        rootLocalName: root.localName,
        rootNamespace: root.namespaceUri,
        customizationId,
        profileId,
        isEn16931Profile,
        typeCode,
        xmlEncoding,
      },
      warnings,
    }
  }

  if (root.localName === 'CreditNote') {
    if (root.namespaceUri !== EN16931_NAMESPACES.ublCreditNote) {
      return {
        ok: false,
        diagnostic: createDiagnostic({
          ruleId: 'XML-008',
          severity: 'error',
          whatFailed: `Invalid namespace "${root.namespaceUri ?? '(none)'}" on root <${root.name}>`,
          expected: `UBL 2.1 CreditNote namespace "${EN16931_NAMESPACES.ublCreditNote}"`,
          fix: `Set xmlns="${EN16931_NAMESPACES.ublCreditNote}" on the root <${root.name}> element`,
          line: root.line,
          column: root.column,
          path: `/${root.localName}`,
        }),
      }
    }

    const customizationId = getChildText(root, 'CustomizationID')
    const profileId = getChildText(root, 'ProfileID')
    const typeCode = getChildText(root, 'CreditNoteTypeCode')
    const isEn16931Profile = Boolean(
      customizationId && customizationId.startsWith(EN16931_CUSTOMIZATION_PREFIX),
    )

    if (!isEn16931Profile) {
      warnings.push(
        createDiagnostic({
          ruleId: 'EN16931-PROF-001',
          severity: 'warning',
          whatFailed: customizationId
            ? `CustomizationID "${customizationId}" does not match EN 16931 core prefix`
            : 'Missing CustomizationID (BT-24) on UBL 2.1 CreditNote',
          expected: `CustomizationID starting with "${EN16931_CUSTOMIZATION_PREFIX}"`,
          fix: 'Set <cbc:CustomizationID> to the EN 16931 specification identifier for your profile',
          line: root.line,
          column: root.column,
          path: '/CreditNote/CustomizationID',
        }),
      )
    }

    return {
      ok: true,
      format: {
        syntax: 'UBL-2.1',
        format: 'ubl-credit-note',
        documentKind: 'CreditNote',
        rootLocalName: root.localName,
        rootNamespace: root.namespaceUri,
        customizationId,
        profileId,
        isEn16931Profile,
        typeCode,
        xmlEncoding,
      },
      warnings,
    }
  }

  if (root.localName === 'CrossIndustryInvoice') {
    if (root.namespaceUri !== EN16931_NAMESPACES.ciiCrossIndustryInvoice) {
      return {
        ok: false,
        diagnostic: createDiagnostic({
          ruleId: 'XML-008',
          severity: 'error',
          whatFailed: `Invalid namespace "${root.namespaceUri ?? '(none)'}" on root <${root.name}>`,
          expected: `UN/CEFACT CII namespace "${EN16931_NAMESPACES.ciiCrossIndustryInvoice}"`,
          fix: `Declare xmlns:rsm="${EN16931_NAMESPACES.ciiCrossIndustryInvoice}" (or default xmlns) on <${root.name}>`,
          line: root.line,
          column: root.column,
          path: `/${root.localName}`,
        }),
      }
    }

    const customizationId = getPathText(root, [
      'ExchangedDocumentContext',
      'GuidelineSpecifiedDocumentContextParameter',
      'ID',
    ])
    const profileId = getPathText(root, [
      'ExchangedDocumentContext',
      'BusinessProcessSpecifiedDocumentContextParameter',
      'ID',
    ])
    const typeCode = getPathText(root, ['ExchangedDocument', 'TypeCode'])
    const isEn16931Profile = Boolean(
      customizationId && customizationId.startsWith(EN16931_CUSTOMIZATION_PREFIX),
    )

    if (!isEn16931Profile) {
      warnings.push(
        createDiagnostic({
          ruleId: 'EN16931-PROF-001',
          severity: 'warning',
          whatFailed: customizationId
            ? `GuidelineSpecifiedDocumentContextParameter ID "${customizationId}" does not match EN 16931 core prefix`
            : 'Missing GuidelineSpecifiedDocumentContextParameter ID (BT-24) on CII invoice',
          expected: `Specification ID starting with "${EN16931_CUSTOMIZATION_PREFIX}"`,
          fix: 'Set ExchangedDocumentContext/GuidelineSpecifiedDocumentContextParameter/ID to the EN 16931 URI',
          line: root.line,
          column: root.column,
          path: '/CrossIndustryInvoice/ExchangedDocumentContext/GuidelineSpecifiedDocumentContextParameter/ID',
        }),
      )
    }

    const documentKind: DocumentKind =
      typeCode && CII_CREDIT_NOTE_TYPE_CODES.has(typeCode) ? 'CreditNote' : 'Invoice'

    return {
      ok: true,
      format: {
        syntax: 'CII',
        format: 'cii',
        documentKind,
        rootLocalName: root.localName,
        rootNamespace: root.namespaceUri,
        customizationId,
        profileId,
        isEn16931Profile,
        typeCode,
        xmlEncoding,
      },
      warnings,
    }
  }

  return {
    ok: false,
    diagnostic: createDiagnostic({
      ruleId: 'XML-007',
      severity: 'error',
      whatFailed: `Unsupported root element <${root.name}>`,
      expected: 'UBL 2.1 <Invoice>, UBL 2.1 <CreditNote>, or CII <CrossIndustryInvoice>',
      fix: 'Upload a valid EN 16931 e-invoice XML file using UBL 2.1 or UN/CEFACT CII syntax',
      line: root.line,
      column: root.column,
      path: `/${root.localName}`,
    }),
  }
}

export function parseInvoiceXml(
  xmlInput: string,
  options?: ParseXmlOptions,
): ParseInvoiceXmlResult {
  if (typeof xmlInput !== 'string') {
    return {
      ok: false,
      format: null,
      root: null,
      diagnostics: [
        createDiagnostic({
          ruleId: 'XML-001',
          severity: 'error',
          whatFailed: 'Invoice XML input is not a string',
          expected: 'A UTF-8 XML string containing an EN 16931 invoice',
          fix: 'Read the uploaded file as UTF-8 text before calling parseInvoiceXml',
        }),
      ],
    }
  }

  const reader = new SafeXmlReader(xmlInput, options)
  try {
    const root = reader.parse()
    const detected = detectInvoiceFormat(root, reader.xmlEncoding)
    if (!detected.ok) {
      return {
        ok: false,
        format: null,
        root: null,
        diagnostics: [detected.diagnostic],
      }
    }

    return {
      ok: true,
      format: detected.format,
      root,
      diagnostics: detected.warnings,
    }
  } catch (err) {
    if (err instanceof XmlParseAbort) {
      return {
        ok: false,
        format: null,
        root: null,
        diagnostics: [err.diagnostic],
      }
    }
    throw err
  }
}
