import { DAY, toDate } from "@/utils/date";

const round = (n) => Math.round(n * 100) / 100;

export function lineItemTotals(item) {
  const subtotal = item.quantity * item.unitPrice;
  const discount = subtotal * (item.discountPct / 100);
  const tax = (subtotal - discount) * (item.taxPct / 100);
  return { subtotal: round(subtotal), discount: round(discount), tax: round(tax), total: round(subtotal - discount + tax) };
}

export function documentTotals(items) {
  return items.map(lineItemTotals).reduce(
    (acc, t) => ({
      subtotal: round(acc.subtotal + t.subtotal),
      discount: round(acc.discount + t.discount),
      tax: round(acc.tax + t.tax),
      total: round(acc.total + t.total),
    }),
    { subtotal: 0, discount: 0, tax: 0, total: 0 },
  );
}

/** Net revenue (excluding tax) of a document. */
export const netRevenue = (items) => {
  const t = documentTotals(items);
  return t.subtotal - t.discount;
};

/** Only verified or reconciled payments count toward the invoice balance. */
export const countsTowardBalance = (p) => p.status === "VERIFIED" || p.status === "RECONCILED";

export function invoicePaid(invoice, payments) {
  return round(payments.filter((p) => p.invoiceId === invoice.id && !p.deletedAt && countsTowardBalance(p)).reduce((acc, p) => acc + p.amount, 0));
}

export function invoiceBalance(invoice, payments) {
  return round(Math.max(documentTotals(invoice.items).total - invoicePaid(invoice, payments), 0));
}

/** Status derived from payments and the due date (DRAFT and CANCELLED are terminal/manual). */
export function deriveInvoiceStatus(invoice, payments, now) {
  if (invoice.status === "DRAFT" || invoice.status === "CANCELLED") return invoice.status;
  const total = documentTotals(invoice.items).total;
  const paid = invoicePaid(invoice, payments);
  if (paid >= total - 0.5) return "PAID";
  if (toDate(invoice.dueDate) < now) return "OVERDUE";
  if (paid > 0) return "PARTIALLY_PAID";
  return "SENT";
}

export const daysOverdue = (invoice, now) => Math.max(0, Math.floor((now.getTime() - toDate(invoice.dueDate).getTime()) / DAY));

export function receivablesAging(invoices, payments, now) {
  const buckets = { current: 0, d1_30: 0, d31_60: 0, d60plus: 0, total: 0 };
  for (const invoice of invoices) {
    if (invoice.status === "DRAFT" || invoice.status === "CANCELLED" || invoice.deletedAt) continue;
    const balance = invoiceBalance(invoice, payments);
    if (balance <= 0) continue;
    const days = daysOverdue(invoice, now);
    if (days === 0) buckets.current += balance;
    else if (days <= 30) buckets.d1_30 += balance;
    else if (days <= 60) buckets.d31_60 += balance;
    else buckets.d60plus += balance;
    buckets.total += balance;
  }
  return buckets;
}

export const monthlyRecurringRevenue = (clients) => clients.filter((c) => c.status === "ACTIVE" && !c.deletedAt).reduce((acc, c) => acc + c.monthlyRetainer, 0);

/** Net invoiced revenue (ex-tax) issued within [from, to). */
export function invoicedRevenue(invoices, from, to) {
  return invoices
    .filter((i) => i.status !== "DRAFT" && i.status !== "CANCELLED" && !i.deletedAt)
    .filter((i) => {
      const d = toDate(i.issueDate);
      return d >= from && d < to;
    })
    .reduce((acc, i) => acc + netRevenue(i.items), 0);
}

export function collectedRevenue(payments, from, to) {
  return payments
    .filter((p) => countsTowardBalance(p) && !p.deletedAt)
    .filter((p) => {
      const d = toDate(p.receivedAt);
      return d >= from && d < to;
    })
    .reduce((acc, p) => acc + p.amount, 0);
}
