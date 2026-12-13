import { PERMISSIONS as P } from "@/config/permissions";
import { SYSTEM_CONFIG } from "@/config/system";
import { DomainError, ValidationError } from "@/lib/errors";
import { addDays, toDayKey } from "@/utils/date";
import { formatMoney } from "@/utils/format";
import { createToken } from "@/utils/id";
import { logActivity } from "./activity.service";
import { authorize, employeesWith, nameOf } from "./auth.service";
import { deriveInvoiceStatus, documentTotals } from "./engines";
import { notify } from "./notification.service";
import { repos } from "./repositories";

const year = () => new Date().getFullYear();
const nextNumber = (prefix, existing) => {
  const max = existing
    .map((n) => Number(n.split("-").pop()))
    .filter(Number.isFinite)
    .reduce((a, b) => Math.max(a, b), 0);
  return `${prefix}-${year()}-${String(max + 1).padStart(4, "0")}`;
};

function validateItems(items) {
  if (!items.length) throw new ValidationError("Add at least one line item.");
  for (const item of items) {
    if (!item.service.trim()) throw new ValidationError("Every line item needs a service name.");
    if (item.quantity <= 0 || item.unitPrice < 0) throw new ValidationError("Quantity and unit price must be positive.");
    if (item.discountPct < 0 || item.discountPct > 100) throw new ValidationError("Discount must be between 0 and 100%.");
  }
}

/* ---------------------------------- Quotes ---------------------------------- */

export function createQuote(actorId, input) {
  authorize(actorId, P.QUOTES_MANAGE);
  if (!input.title.trim()) throw new ValidationError("Quote title is required.");
  validateItems(input.items);
  const quote = repos.quotes.insert({
    ...input,
    number: nextNumber(
      "QT",
      repos.quotes.list({ includeDeleted: true }).map((q) => q.number),
    ),
    status: "DRAFT",
    shareToken: createToken(),
    issueDate: new Date().toISOString(),
    createdById: actorId,
    clientResponse: null,
    invoiceId: null,
  });
  logActivity({
    actorId,
    action: "quote.created",
    entityType: "quote",
    entityId: quote.id,
    clientId: quote.clientId,
    summary: `${nameOf(actorId)} created quote ${quote.number} (${formatMoney(documentTotals(quote.items).total)})`,
  });
  return quote;
}

export function sendQuote(actorId, quoteId) {
  authorize(actorId, P.QUOTES_MANAGE);
  const current = repos.quotes.get(quoteId);
  if (!current) throw new DomainError("Quote not found.");
  if (!["DRAFT", "CHANGES_REQUESTED"].includes(current.status)) throw new DomainError("Only draft quotes or quotes with requested changes can be sent.");
  const quote = repos.quotes.update(quoteId, { status: "SENT", issueDate: new Date().toISOString() });
  logActivity({
    actorId,
    action: "quote.sent",
    entityType: "quote",
    entityId: quoteId,
    clientId: quote.clientId,
    summary: `${nameOf(actorId)} sent quote ${quote.number} to ${repos.clients.get(quote.clientId)?.companyName}`,
  });
  return quote;
}

export const findQuoteByToken = (token) => repos.quotes.list().find((q) => q.shareToken === token) ?? null;

/** Public client action via the shareable link (no internal session). */
export function respondToQuote(token, action, note) {
  const quote = findQuoteByToken(token);
  if (!quote) throw new DomainError("This quote link is invalid or has expired.");
  if (!["SENT", "CHANGES_REQUESTED"].includes(quote.status)) throw new DomainError("This quote is no longer awaiting a response.");
  if (!["APPROVED", "REJECTED", "CHANGES_REQUESTED"].includes(action)) throw new ValidationError("Unknown response.");
  if (quote.validUntil && toDayKey(new Date()) > toDayKey(quote.validUntil)) throw new DomainError("This quote has expired. Please ask the agency for an updated quote.");
  if (action !== "APPROVED" && !note?.trim()) throw new ValidationError("Please add a short note for the agency.");
  repos.quotes.update(quote.id, { status: action, clientResponse: { action, note, at: new Date().toISOString() } });
  const client = repos.clients.get(quote.clientId);
  logActivity({
    actorId: null,
    action: `quote.client_${action.toLowerCase()}`,
    entityType: "quote",
    entityId: quote.id,
    clientId: quote.clientId,
    summary: `${client?.primaryContact.name ?? "Client"} ${action === "APPROVED" ? "approved" : action === "REJECTED" ? "rejected" : "requested changes to"} quote ${quote.number}`,
  });
  notify({
    recipientIds: [quote.createdById, client?.accountManagerId],
    type: "CLIENT_FEEDBACK",
    title: `Quote ${quote.number} ${action === "APPROVED" ? "approved" : action === "REJECTED" ? "rejected" : "needs changes"}`,
    body: note || `${client?.companyName} approved the quote.`,
    link: `/quotes/${quote.id}`,
  });
}

export function convertQuoteToInvoice(actorId, quoteId) {
  authorize(actorId, P.INVOICES_MANAGE);
  const quote = repos.quotes.get(quoteId);
  if (!quote) throw new DomainError("Quote not found.");
  if (quote.status !== "APPROVED") throw new DomainError("Only approved quotes can be converted to invoices.");
  const invoice = createInvoice(actorId, { clientId: quote.clientId, projectId: quote.projectId, items: quote.items, quoteId, notes: quote.notes });
  repos.quotes.update(quoteId, { status: "CONVERTED", invoiceId: invoice.id });
  logActivity({
    actorId,
    action: "quote.converted",
    entityType: "quote",
    entityId: quoteId,
    clientId: quote.clientId,
    summary: `${nameOf(actorId)} converted ${quote.number} into invoice ${invoice.number}`,
  });
  return invoice;
}

/* --------------------------------- Invoices --------------------------------- */

export function createInvoice(actorId, input) {
  authorize(actorId, P.INVOICES_MANAGE);
  validateItems(input.items);
  const client = repos.clients.get(input.clientId);
  const issue = new Date();
  const invoice = repos.invoices.insert({
    number: nextNumber(
      "INV",
      repos.invoices.list({ includeDeleted: true }).map((i) => i.number),
    ),
    clientId: input.clientId,
    projectId: input.projectId,
    quoteId: input.quoteId ?? null,
    items: input.items.map((i) => ({ ...i, taxPct: i.taxPct ?? SYSTEM_CONFIG.finance.defaultTaxPct })),
    issueDate: issue.toISOString(),
    dueDate: input.dueDate ?? addDays(issue, client?.paymentTermsDays ?? 30).toISOString(),
    status: "DRAFT",
    notes: input.notes ?? "",
    remindersSent: 0,
  });
  logActivity({
    actorId,
    action: "invoice.created",
    entityType: "invoice",
    entityId: invoice.id,
    clientId: invoice.clientId,
    summary: `${nameOf(actorId)} created invoice ${invoice.number} for ${client?.companyName}`,
  });
  return invoice;
}

export function sendInvoice(actorId, invoiceId) {
  authorize(actorId, P.INVOICES_MANAGE);
  if (repos.invoices.get(invoiceId)?.status !== "DRAFT") throw new DomainError("Only draft invoices can be sent.");
  const invoice = repos.invoices.update(invoiceId, { status: "SENT", issueDate: new Date().toISOString() });
  syncInvoiceStatus(invoiceId);
  logActivity({
    actorId,
    action: "invoice.sent",
    entityType: "invoice",
    entityId: invoiceId,
    clientId: invoice.clientId,
    summary: `${nameOf(actorId)} sent invoice ${invoice.number}`,
  });
}

export function cancelInvoice(actorId, invoiceId) {
  authorize(actorId, P.INVOICES_MANAGE);
  const current = repos.invoices.get(invoiceId);
  if (!current) throw new DomainError("Invoice not found.");
  if (repos.payments.list().some((p) => p.invoiceId === invoiceId && p.status !== "REJECTED")) throw new DomainError("Invoices with recorded payments can't be cancelled.");
  const invoice = repos.invoices.update(invoiceId, { status: "CANCELLED" });
  logActivity({
    actorId,
    action: "invoice.cancelled",
    entityType: "invoice",
    entityId: invoiceId,
    clientId: invoice.clientId,
    summary: `${nameOf(actorId)} cancelled invoice ${invoice.number}`,
  });
}

export function sendInvoiceReminder(actorId, invoiceId) {
  if (actorId) authorize(actorId, P.INVOICES_MANAGE);
  const invoice = repos.invoices.get(invoiceId);
  if (!invoice) return;
  repos.invoices.update(invoiceId, { remindersSent: invoice.remindersSent + 1 });
  logActivity({
    actorId,
    action: "invoice.reminder",
    entityType: "invoice",
    entityId: invoiceId,
    clientId: invoice.clientId,
    summary: `Payment reminder #${invoice.remindersSent + 1} sent for ${invoice.number}`,
  });
}

/** Re-derives invoice status from payments; fires INVOICE_PAID when it flips to paid. */
export function syncInvoiceStatus(invoiceId, now = new Date()) {
  const invoice = repos.invoices.get(invoiceId);
  if (!invoice) return;
  const next = deriveInvoiceStatus(invoice, repos.payments.list(), now);
  if (next === invoice.status) return;
  repos.invoices.update(invoiceId, { status: next });
  const client = repos.clients.get(invoice.clientId);
  if (next === "PAID") {
    logActivity({
      actorId: null,
      action: "invoice.paid",
      entityType: "invoice",
      entityId: invoiceId,
      clientId: invoice.clientId,
      summary: `Invoice ${invoice.number} is fully paid`,
    });
    notify({
      recipientIds: [client?.accountManagerId, ...employeesWith(P.PAYMENTS_RECONCILE).map((e) => e.id)],
      type: "INVOICE_PAID",
      title: `Invoice paid: ${invoice.number}`,
      body: `${client?.companyName} — ${formatMoney(documentTotals(invoice.items).total)}`,
      link: `/invoices/${invoiceId}`,
    });
  }
  if (next === "OVERDUE") {
    notify({
      recipientIds: [client?.accountManagerId, ...employeesWith(P.INVOICES_MANAGE).map((e) => e.id)],
      type: "INVOICE_OVERDUE",
      title: `Invoice overdue: ${invoice.number}`,
      body: `${client?.companyName} passed the due date.`,
      link: `/invoices/${invoiceId}`,
    });
  }
}

/* --------------------------------- Payments --------------------------------- */

export function recordPayment(actorId, input) {
  authorize(actorId, P.PAYMENTS_RECONCILE);
  if (input.amount <= 0) throw new ValidationError("Payment amount must be greater than zero.");
  if (!input.reference.trim()) throw new ValidationError("A transaction reference is required.");
  const target = repos.invoices.get(input.invoiceId);
  if (!target || ["DRAFT", "CANCELLED"].includes(target.status)) throw new DomainError("Payments can only be recorded against sent invoices.");
  const recorded = repos.payments
    .list()
    .filter((p) => p.invoiceId === target.id && p.status !== "REJECTED")
    .reduce((a, p) => a + p.amount, 0);
  const outstanding = documentTotals(target.items).total - recorded;
  if (input.amount > outstanding + 0.005) throw new ValidationError(`Amount exceeds the outstanding balance of ${formatMoney(Math.max(outstanding, 0))}.`);
  const payment = repos.payments.insert({ ...input, status: "PENDING", verifiedById: null, reconciledById: null });
  const invoice = repos.invoices.get(input.invoiceId);
  logActivity({
    actorId,
    action: "payment.recorded",
    entityType: "payment",
    entityId: payment.id,
    clientId: invoice?.clientId,
    summary: `${nameOf(actorId)} recorded ${formatMoney(input.amount)} against ${invoice?.number}`,
  });
  return payment;
}

function assertPaymentOpen(paymentId) {
  const payment = repos.payments.get(paymentId);
  if (!payment) throw new DomainError("Payment not found.");
  if (payment.status === "RECONCILED" || payment.status === "REJECTED") throw new DomainError(`This payment is already ${payment.status.toLowerCase()}.`);
  return payment;
}

export function verifyPayment(actorId, paymentId) {
  authorize(actorId, P.PAYMENTS_RECONCILE);
  assertPaymentOpen(paymentId);
  const payment = repos.payments.update(paymentId, { status: "VERIFIED", verifiedById: actorId });
  syncInvoiceStatus(payment.invoiceId);
  logActivity({ actorId, action: "payment.verified", entityType: "payment", entityId: paymentId, summary: `${nameOf(actorId)} verified payment ${payment.reference}` });
}

export function reconcilePayment(actorId, paymentId) {
  authorize(actorId, P.PAYMENTS_RECONCILE);
  const current = assertPaymentOpen(paymentId);
  const payment = repos.payments.update(paymentId, { status: "RECONCILED", verifiedById: current.verifiedById ?? actorId, reconciledById: actorId });
  syncInvoiceStatus(payment.invoiceId);
  logActivity({ actorId, action: "payment.reconciled", entityType: "payment", entityId: paymentId, summary: `${nameOf(actorId)} reconciled payment ${payment.reference}` });
}

export function rejectPayment(actorId, paymentId, note) {
  authorize(actorId, P.PAYMENTS_RECONCILE);
  assertPaymentOpen(paymentId);
  if (!note?.trim()) throw new ValidationError("Add a reason for rejecting this payment.");
  const payment = repos.payments.update(paymentId, { status: "REJECTED", note });
  syncInvoiceStatus(payment.invoiceId);
  logActivity({ actorId, action: "payment.rejected", entityType: "payment", entityId: paymentId, summary: `${nameOf(actorId)} rejected payment ${payment.reference}` });
}

/* --------------------------------- Expenses --------------------------------- */

export function createExpense(actorId, input) {
  authorize(actorId, P.EXPENSES_MANAGE);
  if (!input.description.trim()) throw new ValidationError("Description is required.");
  if (input.amount <= 0) throw new ValidationError("Amount must be greater than zero.");
  const expense = repos.expenses.insert({ ...input, status: "PENDING", submittedById: actorId });
  logActivity({
    actorId,
    action: "expense.created",
    entityType: "expense",
    entityId: expense.id,
    clientId: expense.clientId,
    summary: `${nameOf(actorId)} submitted ${formatMoney(expense.amount)} expense: ${expense.description}`,
  });
  return expense;
}

export function reviewExpense(actorId, expenseId, decision) {
  authorize(actorId, P.EXPENSES_MANAGE);
  const current = repos.expenses.get(expenseId);
  if (!current) throw new DomainError("Expense not found.");
  if (current.status !== "PENDING") throw new DomainError("This expense was already reviewed.");
  if (!["APPROVED", "REJECTED"].includes(decision)) throw new ValidationError("Unknown decision.");
  if (current.submittedById === actorId) throw new DomainError("You can't approve or reject your own expense.");
  const expense = repos.expenses.update(expenseId, { status: decision, reviewedById: actorId, reviewedAt: new Date().toISOString() });
  logActivity({
    actorId,
    action: `expense.${decision.toLowerCase()}`,
    entityType: "expense",
    entityId: expenseId,
    clientId: expense.clientId,
    summary: `${nameOf(actorId)} ${decision.toLowerCase()} expense: ${expense.description}`,
  });
}
