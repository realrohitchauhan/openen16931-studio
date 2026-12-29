import { AlertCircle, Building2, FileText, Receipt } from 'lucide-react';
import type { NormalizedInvoice, PartySummary, ValidationReport } from '../core';

interface InvoicePreviewProps {
  report: ValidationReport | null;
  onJumpToDiagnostics: () => void;
}

function formatMoney(value: number | null | undefined, currency: string | null): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return currency ? `${value.toFixed(2)} ${currency}` : value.toFixed(2);
}

function formatQty(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function PartyCard({ title, party }: { title: string; party: PartySummary }) {
  const addressLines = [
    party.address.street,
    party.address.additionalStreet,
    [party.address.postalCode, party.address.city].filter(Boolean).join(' '),
    [party.address.countrySubdivision, party.address.countryCode]
      .filter(Boolean)
      .join(' · '),
  ].filter((line): line is string => Boolean(line && line.trim().length > 0));

  return (
    <div className="border border-[#E2E8F0] rounded-md p-3.5 bg-[#F8FAFC] flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-[#475569]">
        <Building2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
        <span>{title}</span>
      </div>
      <div className="text-sm font-semibold text-[#0F172A] break-words">
        {party.name ?? 'Missing party name'}
      </div>
      {party.tradingName ? (
        <div className="text-xs text-[#475569] break-words">Trading as: {party.tradingName}</div>
      ) : null}
      <div className="text-xs text-[#475569] leading-relaxed">
        {addressLines.length > 0 ? (
          addressLines.map((line, i) => <div key={i}>{line}</div>)
        ) : (
          <div className="italic text-[#94A3B8]">No postal address supplied</div>
        )}
      </div>
      <div className="pt-1 mt-auto border-t border-[#E2E8F0] flex flex-col gap-0.5 text-[11px] font-mono tabular-nums text-[#334155]">
        {party.vatId ? <div>VAT ID: {party.vatId}</div> : null}
        {party.taxRegistrationId ? <div>Tax ID: {party.taxRegistrationId}</div> : null}
        {party.legalRegistrationId ? <div>Reg ID: {party.legalRegistrationId}</div> : null}
        {party.electronicAddress ? (
          <div className="truncate">
            Endpoint: {party.electronicAddressScheme ? `${party.electronicAddressScheme}:` : ''}
            {party.electronicAddress}
          </div>
        ) : null}
        {party.contactEmail ? <div className="truncate">Email: {party.contactEmail}</div> : null}
      </div>
    </div>
  );
}

function StructuredInvoiceView({
  invoice,
  report,
}: {
  invoice: NormalizedInvoice;
  report: ValidationReport;
}) {
  const currency = invoice.currencyCode;
  const docHeading =
    invoice.documentKind === 'credit-note' ? 'Credit Note' : 'Commercial Invoice';

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <div className="bg-white border border-[#E2E8F0] rounded-md p-4 flex flex-col gap-3 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-[#0F766E]">
              {docHeading} · {invoice.syntax} ({invoice.typeCode ?? '—'})
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-[#0F172A] break-all">
              {invoice.id ?? 'Missing Invoice ID'}
            </h3>
          </div>
          <span
            className={`px-2 py-0.5 text-xs font-semibold rounded border tabular-nums shrink-0 ${
              report.summary.status === 'valid'
                ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                : report.summary.status === 'valid-with-warnings'
                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {report.summary.status === 'valid'
              ? 'Valid (Pre-Check)'
              : report.summary.status === 'valid-with-warnings'
                ? 'Valid w/ Warnings'
                : `${report.summary.failCount} Rule Failure(s)`}
          </span>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="min-w-0">
            <dt className="text-[#64748B]">Issue Date (BT-2)</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-[#0F172A]">
              {invoice.issueDate ?? invoice.issueDateRaw ?? '—'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[#64748B]">Due Date (BT-9)</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-[#0F172A]">
              {invoice.dueDate ?? invoice.dueDateRaw ?? '—'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[#64748B]">Currency (BT-5)</dt>
            <dd className="mt-0.5 font-medium font-mono text-[#0F172A]">
              {currency ?? '—'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[#64748B]">Buyer / Order Ref</dt>
            <dd className="mt-0.5 font-medium font-mono text-[#0F172A] truncate">
              {invoice.buyerReference ?? invoice.orderReference ?? '—'}
            </dd>
          </div>
        </dl>

        {invoice.customizationId ? (
          <div className="text-[11px] font-mono text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded px-2.5 py-1.5 break-all">
            Profile: {invoice.customizationId}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
        <PartyCard title="Seller (Supplier)" party={invoice.seller} />
        <PartyCard title="Buyer (Customer)" party={invoice.buyer} />
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-md p-4 flex flex-col gap-2.5 min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
          <Receipt className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
          <span>Invoice Lines ({invoice.lines.length})</span>
        </div>
        <div className="overflow-x-auto border border-[#E2E8F0] rounded">
          <table className="w-full text-xs border-collapse min-w-[540px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] uppercase text-[10px] tracking-wider">
                <th className="py-2 px-2.5 text-left font-semibold">Line</th>
                <th className="py-2 px-2.5 text-left font-semibold">Item</th>
                <th className="py-2 px-2.5 text-right font-semibold">Qty</th>
                <th className="py-2 px-2.5 text-right font-semibold">Net Price</th>
                <th className="py-2 px-2.5 text-right font-semibold">VAT</th>
                <th className="py-2 px-2.5 text-right font-semibold">Line Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {invoice.lines.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 px-3 text-center text-[#64748B]">
                    No line items found in document.
                  </td>
                </tr>
              ) : (
                invoice.lines.map((line, index) => (
                  <tr key={`${line.id ?? 'row'}-${index}`} className="hover:bg-[#F8FAFC]">
                    <td className="py-2 px-2.5 font-mono tabular-nums text-[#475569] whitespace-nowrap">
                      {line.id ?? '—'}
                    </td>
                    <td className="py-2 px-2.5 min-w-[160px]">
                      <div className="font-medium text-[#0F172A]">
                        {line.name ?? 'Missing item name'}
                      </div>
                      {line.description ? (
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          {line.description}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatQty(line.quantity)} {line.unitCode ?? ''}
                    </td>
                    <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatMoney(line.netPrice, currency)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {line.vatCategoryCode ?? '—'}
                      {line.vatRate !== null ? ` ${line.vatRate}%` : ''}
                    </td>
                    <td className="py-2 px-2.5 text-right font-semibold tabular-nums whitespace-nowrap text-[#0F172A]">
                      {formatMoney(line.lineNetAmount, currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-md p-4 flex flex-col gap-2.5 min-w-0">
        <h3 className="text-xs font-semibold text-[#0F172A]">
          VAT Breakdown ({invoice.vatBreakdown.length})
        </h3>
        <div className="overflow-x-auto border border-[#E2E8F0] rounded">
          <table className="w-full text-xs border-collapse min-w-[440px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] uppercase text-[10px] tracking-wider">
                <th className="py-2 px-2.5 text-left font-semibold">Category</th>
                <th className="py-2 px-2.5 text-right font-semibold">Rate</th>
                <th className="py-2 px-2.5 text-right font-semibold">Taxable Base</th>
                <th className="py-2 px-2.5 text-right font-semibold">VAT Amount</th>
                <th className="py-2 px-2.5 text-left font-semibold">Exemption</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {invoice.vatBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 px-3 text-center text-[#64748B]">
                    No VAT breakdown entries found.
                  </td>
                </tr>
              ) : (
                invoice.vatBreakdown.map((vb, idx) => (
                  <tr key={`${vb.categoryCode ?? 'vat'}-${idx}`}>
                    <td className="py-2 px-2.5 font-mono font-semibold text-[#0F172A]">
                      {vb.categoryCode ?? '—'}
                    </td>
                    <td className="py-2 px-2.5 text-right tabular-nums">
                      {vb.rate !== null ? `${vb.rate}%` : '—'}
                    </td>
                    <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatMoney(vb.taxableAmount, currency)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-medium tabular-nums whitespace-nowrap">
                      {formatMoney(vb.taxAmount, currency)}
                    </td>
                    <td className="py-2 px-2.5 text-[#475569]">
                      {vb.exemptionReason ?? vb.exemptionReasonCode ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-md p-4 flex flex-col gap-2 min-w-0">
        <h3 className="text-xs font-semibold text-[#0F172A]">Monetary Totals</h3>
        <div className="overflow-x-auto border border-[#E2E8F0] rounded">
          <table className="w-full text-xs border-collapse">
            <tbody className="divide-y divide-[#F1F5F9]">
              <tr>
                <td className="py-2 px-3 text-[#475569]">Line Extension Sum (BT-106)</td>
                <td className="py-2 px-3 text-right font-medium tabular-nums whitespace-nowrap">
                  {formatMoney(invoice.totals.lineExtensionAmount, currency)}
                </td>
              </tr>
              {invoice.totals.allowanceTotalAmount ? (
                <tr>
                  <td className="py-2 px-3 text-[#475569]">Allowances (BT-107)</td>
                  <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
                    -{formatMoney(invoice.totals.allowanceTotalAmount, currency)}
                  </td>
                </tr>
              ) : null}
              {invoice.totals.chargeTotalAmount ? (
                <tr>
                  <td className="py-2 px-3 text-[#475569]">Charges (BT-108)</td>
                  <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
                    {formatMoney(invoice.totals.chargeTotalAmount, currency)}
                  </td>
                </tr>
              ) : null}
              <tr>
                <td className="py-2 px-3 text-[#475569]">Tax Exclusive Total (BT-109)</td>
                <td className="py-2 px-3 text-right font-medium tabular-nums whitespace-nowrap">
                  {formatMoney(invoice.totals.taxExclusiveAmount, currency)}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 text-[#475569]">VAT Total (BT-110)</td>
                <td className="py-2 px-3 text-right font-medium tabular-nums whitespace-nowrap">
                  {formatMoney(invoice.totals.taxTotalAmount, currency)}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 text-[#475569]">Tax Inclusive Total (BT-112)</td>
                <td className="py-2 px-3 text-right font-medium tabular-nums whitespace-nowrap">
                  {formatMoney(invoice.totals.taxInclusiveAmount, currency)}
                </td>
              </tr>
              {invoice.totals.prepaidAmount ? (
                <tr>
                  <td className="py-2 px-3 text-[#475569]">Prepaid Amount (BT-113)</td>
                  <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
                    -{formatMoney(invoice.totals.prepaidAmount, currency)}
                  </td>
                </tr>
              ) : null}
              {invoice.totals.roundingAmount ? (
                <tr>
                  <td className="py-2 px-3 text-[#475569]">Rounding (BT-114)</td>
                  <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
                    {formatMoney(invoice.totals.roundingAmount, currency)}
                  </td>
                </tr>
              ) : null}
              <tr className="bg-[#F0FDFA] border-t-2 border-[#0F766E]">
                <td className="py-2.5 px-3 font-semibold text-[#0F766E]">
                  Amount Due (BT-115)
                </td>
                <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap text-[#0F766E]">
                  {formatMoney(invoice.totals.payableAmount, currency)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {invoice.paymentMeans || invoice.paymentTerms || invoice.notes.length > 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-md p-4 flex flex-col gap-2 text-xs text-[#475569] min-w-0">
          <h3 className="font-semibold text-[#0F172A]">Payment &amp; Notes</h3>
          {invoice.paymentMeans?.iban ? (
            <div className="font-mono tabular-nums break-all">
              IBAN: {invoice.paymentMeans.iban}
              {invoice.paymentMeans.bic ? ` · BIC: ${invoice.paymentMeans.bic}` : ''}
            </div>
          ) : null}
          {invoice.paymentTerms ? <div>Terms: {invoice.paymentTerms}</div> : null}
          {invoice.notes.map((note, idx) => (
            <div key={idx} className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-2">
              {note}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function InvoicePreview({ report, onJumpToDiagnostics }: InvoicePreviewProps) {
  if (!report) {
    return (
      <section className="bg-white border border-[#E2E8F0] rounded-md p-6 text-center flex flex-col items-center gap-2.5">
        <div
          className="w-10 h-10 rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] flex items-center justify-center"
          aria-hidden="true"
        >
          <FileText className="w-5 h-5" />
        </div>
        <h2 className="text-sm font-semibold text-[#0F172A]">No Invoice Preview Available</h2>
        <p className="text-xs text-[#475569] max-w-md">
          Load a UBL 2.1 or CII XML document on the Validate tab to render Seller/Buyer details,
          line items, VAT breakdown, and totals.
        </p>
        <button
          type="button"
          onClick={onJumpToDiagnostics}
          className="px-3 py-1.5 text-xs font-medium rounded border border-[#0F766E] bg-[#0F766E] text-white hover:bg-[#0D5E57]"
        >
          Go to Validate &amp; Diagnostics
        </button>
      </section>
    );
  }

  if (!report.invoice) {
    return (
      <section className="bg-white border border-[#FECACA] rounded-md p-5 flex flex-col gap-3">
        <div className="flex items-start gap-2.5 text-[#B91C1C]">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">
              Structured Preview Unavailable (XML / Format Error)
            </h2>
            <p className="text-xs text-[#7F1D1D] mt-1 leading-relaxed">
              {report.diagnostics[0]?.message ??
                'The XML document could not be parsed into an EN 16931 invoice model.'}
            </p>
          </div>
        </div>
        <div>
          <button
            type="button"
            onClick={onJumpToDiagnostics}
            className="px-3 py-1.5 text-xs font-medium rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#0F766E]"
          >
            Back to Diagnostics
          </button>
        </div>
      </section>
    );
  }

  return <StructuredInvoiceView invoice={report.invoice} report={report} />;
}
