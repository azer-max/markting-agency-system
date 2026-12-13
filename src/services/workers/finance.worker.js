import { daysOverdue } from "../engines";
import { sendInvoiceReminder, syncInvoiceStatus } from "../finance.service";
import { repos } from "../repositories";

const REMINDER_DAYS = [1, 7, 14, 30];

/** Invoice reminders + status refresh (OVERDUE / PAID) background job. */
export function runFinanceSweep(now = new Date()) {
  for (const invoice of repos.invoices.list()) {
    if (invoice.status === "DRAFT" || invoice.status === "CANCELLED" || invoice.status === "PAID") continue;
    syncInvoiceStatus(invoice.id, now);
    const fresh = repos.invoices.get(invoice.id);
    if (fresh?.status !== "OVERDUE") continue;
    const due = REMINDER_DAYS.filter((d) => daysOverdue(fresh, now) >= d).length;
    if (due > fresh.remindersSent) sendInvoiceReminder(null, fresh.id);
  }
}
