import { Plus, Trash2 } from "lucide-react";
import { SYSTEM_CONFIG } from "@/config/system";
import { documentTotals, lineItemTotals } from "@/services/engines";
import { formatMoney } from "@/utils/format";
import { createId } from "@/utils/id";
import { Button, IconButton } from "@/components/ui/Button/Button";
import "./LineItemsEditor.css";

export const newLineItem = (service = "") => ({ id: createId("li"), service, quantity: 1, unitPrice: 0, discountPct: 0, taxPct: SYSTEM_CONFIG.finance.defaultTaxPct });

/** Editable Service / Qty / Unit price / Discount / Tax / Total grid with live totals. */
export function LineItemsEditor({ items, onChange }) {
  const update = (id, patch) => onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const totals = documentTotals(items);

  return (
    <div className="line-items">
      <div className="line-items__table" role="table" aria-label="Line items">
        <div className="line-items__row line-items__row--head" role="row">
          <span role="columnheader">Service</span>
          <span role="columnheader">Qty</span>
          <span role="columnheader">Unit price</span>
          <span role="columnheader">Disc %</span>
          <span role="columnheader">Tax %</span>
          <span role="columnheader" className="line-items__num">
            Total
          </span>
          <span />
        </div>
        {items.map((item) => (
          <div key={item.id} className="line-items__row" role="row">
            <input className="input" aria-label="Service" value={item.service} onChange={(e) => update(item.id, { service: e.target.value })} placeholder="e.g. 12 static posts" />
            <input className="input" aria-label="Quantity" type="number" min={1} value={item.quantity} onChange={(e) => update(item.id, { quantity: Number(e.target.value) })} />
            <input
              className="input"
              aria-label="Unit price"
              type="number"
              min={0}
              step={100}
              value={item.unitPrice}
              onChange={(e) => update(item.id, { unitPrice: Number(e.target.value) })}
            />
            <input
              className="input"
              aria-label="Discount percent"
              type="number"
              min={0}
              max={100}
              value={item.discountPct}
              onChange={(e) => update(item.id, { discountPct: Number(e.target.value) })}
            />
            <input
              className="input"
              aria-label="Tax percent"
              type="number"
              min={0}
              max={100}
              value={item.taxPct}
              onChange={(e) => update(item.id, { taxPct: Number(e.target.value) })}
            />
            <span className="line-items__num mono">{formatMoney(lineItemTotals(item).total)}</span>
            <IconButton icon={Trash2} label="Remove line" size="sm" disabled={items.length === 1} onClick={() => onChange(items.filter((i) => i.id !== item.id))} />
          </div>
        ))}
      </div>
      <div className="line-items__footer">
        <Button type="button" size="sm" variant="ghost" icon={Plus} onClick={() => onChange([...items, newLineItem()])}>
          Add line
        </Button>
        <dl className="line-items__totals">
          <div>
            <dt>Subtotal</dt>
            <dd className="mono">{formatMoney(totals.subtotal)}</dd>
          </div>
          <div>
            <dt>Discount</dt>
            <dd className="mono">−{formatMoney(totals.discount)}</dd>
          </div>
          <div>
            <dt>Tax</dt>
            <dd className="mono">{formatMoney(totals.tax)}</dd>
          </div>
          <div className="line-items__grand">
            <dt>Total</dt>
            <dd className="mono">{formatMoney(totals.total)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
