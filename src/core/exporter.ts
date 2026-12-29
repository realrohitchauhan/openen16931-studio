import type { NormalizedInvoice } from './invoice-model';
import type { ValidationReport } from './validate-invoice';

export interface ExportPayload {
  filename: string;
  mimeType: string;
  content: string;
  byteSize: number;
}

export interface NormalizedJsonExport {
  generator: string;
  disclaimer: string;
  validation: {
    ok: boolean;
    status: string;
    failCount: number;
    warnCount: number;
    passCount: number;
    totalChecks: number;
    nodeCount: number;
  };
  format: {
    syntax: string | null;
    format: string | null;
    documentKind: string | null;
    customizationId: string | null;
    profileId: string | null;
    typeCode: string | null;
  };
  invoice: {
    id: string | null;
    issueDate: string | null;
    dueDate: string | null;
    currencyCode: string | null;
    buyerReference: string | null;
    orderReference: string | null;
    paymentTerms: string | null;
    notes: string[];
    seller: {
      name: string | null;
      vatId: string | null;
      taxRegistrationId: string | null;
      legalRegistrationId: string | null;
      address: NormalizedInvoice['seller']['address'];
    };
    buyer: {
      name: string | null;
      vatId: string | null;
      legalRegistrationId: string | null;
      address: NormalizedInvoice['buyer']['address'];
    };
    lines: Array<{
      id: string | null;
      name: string | null;
      description: string | null;
      quantity: number | null;
      unitCode: string | null;
      netPrice: number | null;
      lineNetAmount: number | null;
      vatCategoryCode: string | null;
      vatRate: number | null;
    }>;
    vatBreakdown: Array<{
      categoryCode: string | null;
      rate: number | null;
      taxableAmount: number | null;
      taxAmount: number | null;
      exemptionReason: string | null;
      exemptionReasonCode: string | null;
    }>;
    totals: {
      lineExtensionAmount: number | null;
      allowanceTotalAmount: number | null;
      chargeTotalAmount: number | null;
      taxExclusiveAmount: number | null;
      taxTotalAmount: number | null;
      taxInclusiveAmount: number | null;
      prepaidAmount: number | null;
      roundingAmount: number | null;
      payableAmount: number | null;
    };
  } | null;
  diagnostics: Array<{
    id: string;
    severity: string;
    category: string;
    message: string;
    line: number | null;
    column: number | null;
  }>;
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;',
};

export function escapeHtml(raw: string | null | undefined): string {
  if (!raw) {
    return '';
  }
  return raw.replace(/[&<>"'`]/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

export function sanitizeFilenameSegment(raw: string | null | undefined): string {
  if (!raw) {
    return 'invoice';
  }
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/\.{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned.length > 0 ? cleaned : 'invoice';
}

function fmtMoney(value: number | null | undefined, currency: string | null): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const formatted = value.toFixed(2);
  return currency ? `${formatted} ${currency}` : formatted;
}

function fmtNumber(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return Number.isInteger(value) && decimals === 0 ? String(value) : value.toFixed(decimals);
}

function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).byteLength;
  }
  return text.length;
}

export function buildNormalizedSummaryObject(
  report: ValidationReport,
): NormalizedJsonExport {
  const inv = report.invoice;
  return {
    generator: 'OpenEN16931 Studio (Client-Side Beta)',
    disclaimer:
      'Client-side pre-check utility only; not formal tax, legal, or regulatory certification.',
    validation: {
      ok: report.ok,
      status: report.summary.status,
      failCount: report.summary.failCount,
      warnCount: report.summary.warnCount,
      passCount: report.summary.passCount,
      totalChecks: report.summary.totalChecks,
      nodeCount: report.nodeCount,
    },
    format: {
      syntax: report.format?.syntax ?? null,
      format: report.format?.format ?? null,
      documentKind: report.format?.documentKind ?? null,
      customizationId: report.format?.customizationId ?? null,
      profileId: report.format?.profileId ?? null,
      typeCode: report.format?.typeCode ?? null,
    },
    invoice: inv
      ? {
          id: inv.id,
          issueDate: inv.issueDate,
          dueDate: inv.dueDate,
          currencyCode: inv.currencyCode,
          buyerReference: inv.buyerReference,
          orderReference: inv.orderReference,
          paymentTerms: inv.paymentTerms,
          notes: inv.notes,
          seller: {
            name: inv.seller.name,
            vatId: inv.seller.vatId,
            taxRegistrationId: inv.seller.taxRegistrationId,
            legalRegistrationId: inv.seller.legalRegistrationId,
            address: {
              street: inv.seller.address.street,
              additionalStreet: inv.seller.address.additionalStreet,
              city: inv.seller.address.city,
              postalCode: inv.seller.address.postalCode,
              countrySubdivision: inv.seller.address.countrySubdivision,
              countryCode: inv.seller.address.countryCode,
            },
          },
          buyer: {
            name: inv.buyer.name,
            vatId: inv.buyer.vatId,
            legalRegistrationId: inv.buyer.legalRegistrationId,
            address: {
              street: inv.buyer.address.street,
              additionalStreet: inv.buyer.address.additionalStreet,
              city: inv.buyer.address.city,
              postalCode: inv.buyer.address.postalCode,
              countrySubdivision: inv.buyer.address.countrySubdivision,
              countryCode: inv.buyer.address.countryCode,
            },
          },
          lines: inv.lines.map((line) => ({
            id: line.id,
            name: line.name,
            description: line.description,
            quantity: line.quantity,
            unitCode: line.unitCode,
            netPrice: line.netPrice,
            lineNetAmount: line.lineNetAmount,
            vatCategoryCode: line.vatCategoryCode,
            vatRate: line.vatRate,
          })),
          vatBreakdown: inv.vatBreakdown.map((vb) => ({
            categoryCode: vb.categoryCode,
            rate: vb.rate,
            taxableAmount: vb.taxableAmount,
            taxAmount: vb.taxAmount,
            exemptionReason: vb.exemptionReason,
            exemptionReasonCode: vb.exemptionReasonCode,
          })),
          totals: {
            lineExtensionAmount: inv.totals.lineExtensionAmount,
            allowanceTotalAmount: inv.totals.allowanceTotalAmount,
            chargeTotalAmount: inv.totals.chargeTotalAmount,
            taxExclusiveAmount: inv.totals.taxExclusiveAmount,
            taxTotalAmount: inv.totals.taxTotalAmount,
            taxInclusiveAmount: inv.totals.taxInclusiveAmount,
            prepaidAmount: inv.totals.prepaidAmount,
            roundingAmount: inv.totals.roundingAmount,
            payableAmount: inv.totals.payableAmount,
          },
        }
      : null,
    diagnostics: report.diagnostics.map((d) => ({
      id: d.id,
      severity: d.severity,
      category: d.category,
      message: d.message,
      line: d.location?.line ?? null,
      column: d.location?.column ?? null,
    })),
  };
}

export function buildJsonDownloadPayload(report: ValidationReport): ExportPayload {
  const summary = buildNormalizedSummaryObject(report);
  const content = `${JSON.stringify(summary, null, 2)}\n`;
  const idPart = sanitizeFilenameSegment(report.invoice?.id);
  return {
    filename: `openen16931-${idPart}.json`,
    mimeType: 'application/json;charset=utf-8',
    content,
    byteSize: utf8ByteLength(content),
  };
}

export function buildXmlDownloadPayload(
  rawXml: string,
  report?: ValidationReport | null,
): ExportPayload {
  const idPart = sanitizeFilenameSegment(report?.invoice?.id);
  return {
    filename: `openen16931-${idPart}.xml`,
    mimeType: 'application/xml;charset=utf-8',
    content: rawXml,
    byteSize: utf8ByteLength(rawXml),
  };
}

function renderPartyHtml(
  label: string,
  party: NormalizedInvoice['seller'],
): string {
  const addrParts = [
    party.address.street,
    party.address.additionalStreet,
    [party.address.postalCode, party.address.city].filter(Boolean).join(' '),
    party.address.countrySubdivision,
    party.address.countryCode,
  ]
    .filter((p): p is string => Boolean(p && p.trim().length > 0))
    .map((p) => escapeHtml(p));

  const identifiers: string[] = [];
  if (party.vatId) {
    identifiers.push(`VAT: ${escapeHtml(party.vatId)}`);
  }
  if (party.taxRegistrationId) {
    identifiers.push(`Tax ID: ${escapeHtml(party.taxRegistrationId)}`);
  }
  if (party.legalRegistrationId) {
    identifiers.push(`Reg ID: ${escapeHtml(party.legalRegistrationId)}`);
  }

  return `<section class="card">
    <div class="eyebrow">${escapeHtml(label)}</div>
    <div class="party-name">${escapeHtml(party.name ?? 'Unnamed Party')}</div>
    ${addrParts.length > 0 ? `<div class="muted">${addrParts.join('<br />')}</div>` : '<div class="muted">No address supplied</div>'}
    ${identifiers.length > 0 ? `<div class="meta-list">${identifiers.map((id) => `<div>${id}</div>`).join('')}</div>` : ''}
  </section>`;
}

export function buildPrintableInvoiceHtml(report: ValidationReport): string {
  const inv = report.invoice;
  const currency = inv?.currencyCode ?? null;
  const docTitle =
    inv?.documentKind === 'credit-note' ? 'Credit Note' : 'Commercial Invoice';
  const docNumber = inv?.id ?? 'Unidentified Document';
  const statusLabel =
    report.summary.status === 'valid'
      ? 'PASS (Pre-Check)'
      : report.summary.status === 'valid-with-warnings'
        ? 'PASS WITH WARNINGS'
        : 'FAILED VALIDATION';
  const statusClass =
    report.summary.status === 'valid'
      ? 'badge-pass'
      : report.summary.status === 'valid-with-warnings'
        ? 'badge-warn'
        : 'badge-fail';

  const linesRows =
    inv && inv.lines.length > 0
      ? inv.lines
          .map(
            (line) => `<tr>
        <td class="num">${escapeHtml(line.id ?? '—')}</td>
        <td>
          <div class="item-name">${escapeHtml(line.name ?? 'Unnamed Item')}</div>
          ${line.description ? `<div class="item-desc">${escapeHtml(line.description)}</div>` : ''}
        </td>
        <td class="num">${escapeHtml(fmtNumber(line.quantity, 2))} ${escapeHtml(line.unitCode ?? '')}</td>
        <td class="num">${escapeHtml(fmtMoney(line.netPrice, currency))}</td>
        <td class="num">${escapeHtml(line.vatCategoryCode ?? '—')}${line.vatRate !== null ? ` (${escapeHtml(String(line.vatRate))}%)` : ''}</td>
        <td class="num strong">${escapeHtml(fmtMoney(line.lineNetAmount, currency))}</td>
      </tr>`,
          )
          .join('\n')
      : `<tr><td colspan="6" class="empty">No invoice lines extracted.</td></tr>`;

  const vatRows =
    inv && inv.vatBreakdown.length > 0
      ? inv.vatBreakdown
          .map(
            (vb) => `<tr>
        <td>${escapeHtml(vb.categoryCode ?? '—')}</td>
        <td class="num">${vb.rate !== null ? `${escapeHtml(String(vb.rate))}%` : '—'}</td>
        <td class="num">${escapeHtml(fmtMoney(vb.taxableAmount, currency))}</td>
        <td class="num">${escapeHtml(fmtMoney(vb.taxAmount, currency))}</td>
        <td>${escapeHtml(vb.exemptionReason ?? vb.exemptionReasonCode ?? '—')}</td>
      </tr>`,
          )
          .join('\n')
      : `<tr><td colspan="5" class="empty">No VAT breakdown entries extracted.</td></tr>`;

  const issues = report.diagnostics.filter((d) => d.severity !== 'pass');
  const issuesBlock =
    issues.length > 0
      ? `<section class="section">
    <h2>Validation Findings (${issues.length})</h2>
    <ul class="diag-list">
      ${issues
        .map(
          (d) => `<li class="diag-${escapeHtml(d.severity)}">
        <span class="diag-sev">${escapeHtml(d.severity.toUpperCase())}</span>
        <span>${escapeHtml(d.message)}</span>
      </li>`,
        )
        .join('\n')}
    </ul>
  </section>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';" />
  <title>${escapeHtml(docTitle)} ${escapeHtml(docNumber)} — OpenEN16931 Studio</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 24px;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      line-height: 1.45;
      font-size: 13px;
    }
    .sheet { max-width: 900px; margin: 0 auto; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 16px;
      border-bottom: 2px solid #0F766E;
      margin-bottom: 20px;
    }
    .eyebrow {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #475569;
      font-weight: 600;
      margin-bottom: 4px;
    }
    h1 { margin: 0; font-size: 22px; font-weight: 700; color: #0F172A; }
    h2 { margin: 0 0 10px 0; font-size: 14px; font-weight: 600; color: #0F172A; }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
      border: 1px solid #E2E8F0;
    }
    .badge-pass { background: #F0FDFA; color: #0F766E; border-color: #99F6E4; }
    .badge-warn { background: #FFFBEB; color: #B45309; border-color: #FDE68A; }
    .badge-fail { background: #FEF2F2; color: #B91C1C; border-color: #FECACA; }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    }
    .card {
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      padding: 14px;
      background: #F8FAFC;
    }
    .party-name { font-size: 15px; font-weight: 600; margin-bottom: 4px; }
    .muted { color: #475569; }
    .meta-list { margin-top: 8px; font-size: 12px; color: #334155; font-variant-numeric: tabular-nums; }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      padding: 12px 14px;
      margin-bottom: 20px;
    }
    .meta-value { font-weight: 600; font-variant-numeric: tabular-nums; }
    .section { margin-bottom: 20px; }
    table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #E2E8F0;
    }
    th, td {
      padding: 8px 10px;
      border-bottom: 1px solid #E2E8F0;
      text-align: left;
      vertical-align: top;
    }
    th {
      background: #F8FAFC;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #475569;
      font-weight: 600;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .strong { font-weight: 600; }
    .item-name { font-weight: 500; }
    .item-desc { font-size: 12px; color: #475569; margin-top: 2px; }
    .empty { text-align: center; color: #64748B; padding: 16px; }
    .totals-wrap { display: flex; justify-content: flex-end; margin-bottom: 20px; }
    .totals-table { width: 340px; }
    .totals-table tr.grand td {
      border-top: 2px solid #0F766E;
      font-weight: 700;
      font-size: 14px;
      background: #F0FDFA;
    }
    .diag-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }
    .diag-list li {
      padding: 8px 10px;
      border: 1px solid #E2E8F0;
      border-radius: 4px;
      font-size: 12px;
    }
    .diag-fail { border-color: #FECACA; background: #FEF2F2; color: #991B1B; }
    .diag-warn { border-color: #FDE68A; background: #FFFBEB; color: #92400E; }
    .diag-sev { font-weight: 700; margin-right: 6px; }
    .footer {
      border-top: 1px solid #E2E8F0;
      padding-top: 12px;
      font-size: 11px;
      color: #64748B;
      display: flex;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    @media print {
      body { padding: 0; }
      .card, th, .totals-table tr.grand td { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
    @media (max-width: 640px) {
      .grid-2, .meta-grid { grid-template-columns: 1fr; }
      .totals-table { width: 100%; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="header">
      <div>
        <div class="eyebrow">OpenEN16931 Studio — ${escapeHtml(report.format?.format ?? 'XML Document')}</div>
        <h1>${escapeHtml(docTitle)} #${escapeHtml(docNumber)}</h1>
      </div>
      <div class="badge ${statusClass}">${escapeHtml(statusLabel)}</div>
    </header>

    <section class="meta-grid">
      <div>
        <div class="eyebrow">Issue Date</div>
        <div class="meta-value">${escapeHtml(inv?.issueDate ?? inv?.issueDateRaw ?? '—')}</div>
      </div>
      <div>
        <div class="eyebrow">Due Date</div>
        <div class="meta-value">${escapeHtml(inv?.dueDate ?? '—')}</div>
      </div>
      <div>
        <div class="eyebrow">Currency</div>
        <div class="meta-value">${escapeHtml(currency ?? '—')}</div>
      </div>
      <div>
        <div class="eyebrow">Buyer / Order Ref</div>
        <div class="meta-value">${escapeHtml(inv?.buyerReference ?? inv?.orderReference ?? '—')}</div>
      </div>
    </section>

    ${
      inv
        ? `<div class="grid-2">
      ${renderPartyHtml('Seller (Accounting Supplier)', inv.seller)}
      ${renderPartyHtml('Buyer (Accounting Customer)', inv.buyer)}
    </div>`
        : ''
    }

    <section class="section">
      <h2>Invoice Lines (${inv?.lines.length ?? 0})</h2>
      <table>
        <thead>
          <tr>
            <th class="num">Line</th>
            <th>Item</th>
            <th class="num">Qty</th>
            <th class="num">Unit Price</th>
            <th class="num">VAT</th>
            <th class="num">Line Net</th>
          </tr>
        </thead>
        <tbody>
          ${linesRows}
        </tbody>
      </table>
    </section>

    <section class="section">
      <h2>VAT Breakdown</h2>
      <table>
        <thead>
          <tr>
            <th>Category</th>
            <th class="num">Rate</th>
            <th class="num">Taxable Base</th>
            <th class="num">VAT Amount</th>
            <th>Exemption Reason</th>
          </tr>
        </thead>
        <tbody>
          ${vatRows}
        </tbody>
      </table>
    </section>

    ${
      inv
        ? `<div class="totals-wrap">
      <table class="totals-table">
        <tbody>
          <tr><td>Sum of Lines (BT-106)</td><td class="num">${escapeHtml(fmtMoney(inv.totals.lineExtensionAmount, currency))}</td></tr>
          <tr><td>Tax Exclusive (BT-109)</td><td class="num">${escapeHtml(fmtMoney(inv.totals.taxExclusiveAmount, currency))}</td></tr>
          <tr><td>VAT Total (BT-110)</td><td class="num">${escapeHtml(fmtMoney(inv.totals.taxTotalAmount, currency))}</td></tr>
          <tr><td>Tax Inclusive (BT-112)</td><td class="num">${escapeHtml(fmtMoney(inv.totals.taxInclusiveAmount, currency))}</td></tr>
          ${inv.totals.prepaidAmount ? `<tr><td>Prepaid (BT-113)</td><td class="num">${escapeHtml(fmtMoney(inv.totals.prepaidAmount, currency))}</td></tr>` : ''}
          <tr class="grand"><td>Amount Due (BT-115)</td><td class="num">${escapeHtml(fmtMoney(inv.totals.payableAmount, currency))}</td></tr>
        </tbody>
      </table>
    </div>`
        : ''
    }

    ${
      inv && inv.notes.length > 0
        ? `<section class="section">
      <h2>Notes</h2>
      <div class="card">${inv.notes.map((n) => `<div>${escapeHtml(n)}</div>`).join('')}</div>
    </section>`
        : ''
    }

    ${issuesBlock}

    <footer class="footer">
      <span>Generated locally in browser memory by OpenEN16931 Studio (Beta pre-check utility).</span>
      <span>Not formal tax, legal, or regulatory certification.</span>
    </footer>
  </div>
</body>
</html>
`;
}

export function buildHtmlDownloadPayload(report: ValidationReport): ExportPayload {
  const html = buildPrintableInvoiceHtml(report);
  const idPart = sanitizeFilenameSegment(report.invoice?.id);
  return {
    filename: `openen16931-${idPart}.html`,
    mimeType: 'text/html;charset=utf-8',
    content: html,
    byteSize: utf8ByteLength(html),
  };
}

export function downloadExportPayload(payload: ExportPayload): boolean {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }
  const blob = new Blob([payload.content], { type: payload.mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = payload.filename;
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
  return true;
}

export function printInvoiceReport(report: ValidationReport): boolean {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }
  const html = buildPrintableInvoiceHtml(report);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('sandbox', 'allow-modals allow-same-origin');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
      URL.revokeObjectURL(blobUrl);
    }, 1500);
  };

  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  };
  iframe.src = blobUrl;
  document.body.appendChild(iframe);
  return true;
}
