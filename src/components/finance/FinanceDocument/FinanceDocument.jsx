import { SYSTEM_CONFIG } from "@/config/system";
import { documentTotals, lineItemTotals } from "@/services/engines";
import { formatMoney } from "@/utils/format";
import { BrandMark } from "@/components/brand/BrandMark/BrandMark";
import "./FinanceDocument.css";

/**
 * Printable quote / invoice body, shared by internal detail pages and the public share link.
 * `meta` is a list of { label, value } shown under the document number.
 */
export function FinanceDocument({ kind, number, title, client, meta, items, notes, footer }) {
  const totals = documentTotals(items);
  const org = SYSTEM_CONFIG.organizationDetails;

  return (
    <article className="fin-doc" aria-label={`${kind} ${number}`}>
      <header className="fin-doc__head">
        <div>
          <BrandMark />
          <address className="fin-doc__org">
            <strong>{SYSTEM_CONFIG.organizationName}</strong>
            <span>{org.address}</span>
            <span>
              {org.email} · {org.phone}
            </span>
            <span>{org.taxId}</span>
          </address>
        </div>
        <div className="fin-doc__id">
          <span className="fin-doc__kind">{kind}</span>
          <strong className="mono">{number}</strong>
          <dl>
            {meta.map((m) => (
              <div key={m.label}>
                <dt>{m.label}</dt>
                <dd>{m.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <section className="fin-doc__parties">
        <div>
          <span className="fin-doc__label">Bill to</span>
          <strong>{client?.companyName}</strong>
          {client?.primaryContact && (
            <span>
              {client.primaryContact.name} · {client.primaryContact.email}
            </span>
          )}
          {client?.city && <span>{client.city}</span>}
        </div>
        {title && (
          <div>
            <span className="fin-doc__label">Subject</span>
            <strong>{title}</strong>
          </div>
        )}
      </section>

      <div className="fin-doc__table-wrap">
        <table className="fin-doc__table">
          <thead>
            <tr>
              <th>Service</th>
              <th className="num">Qty</th>
              <th className="num">Unit price</th>
              <th className="num">Discount</th>
              <th className="num">Tax</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const t = lineItemTotals(item);
              return (
                <tr key={item.id}>
                  <td>{item.service}</td>
                  <td className="num">{item.quantity}</td>
                  <td className="num">{formatMoney(item.unitPrice)}</td>
                  <td className="num">{item.discountPct ? `${item.discountPct}%` : "—"}</td>
                  <td className="num">{item.taxPct}%</td>
                  <td className="num">{formatMoney(t.total)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <dl className="fin-doc__totals">
        <div>
          <dt>Subtotal</dt>
          <dd>{formatMoney(totals.subtotal)}</dd>
        </div>
        {totals.discount > 0 && (
          <div>
            <dt>Discount</dt>
            <dd>− {formatMoney(totals.discount)}</dd>
          </div>
        )}
        <div>
          <dt>Tax</dt>
          <dd>{formatMoney(totals.tax)}</dd>
        </div>
        <div className="fin-doc__grand">
          <dt>Total</dt>
          <dd>{formatMoney(totals.total)}</dd>
        </div>
        {footer}
      </dl>

      {notes && (
        <section className="fin-doc__notes">
          <span className="fin-doc__label">Notes & terms</span>
          <p>{notes}</p>
        </section>
      )}
    </article>
  );
}
