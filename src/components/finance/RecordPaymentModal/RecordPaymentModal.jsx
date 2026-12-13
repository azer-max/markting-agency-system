import { useMemo, useState } from "react";
import { CreditCard } from "lucide-react";
import { SYSTEM_CONFIG } from "@/config/system";
import { useAction } from "@/hooks/useAction";
import { useCollection, useLookups } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { useInvoiceSummaries } from "@/hooks/useInsights";
import { toast } from "@/lib/realtime/eventBus";
import { recordPayment } from "@/services/finance.service";
import { PAYMENT_METHOD_LABELS } from "@/types";
import { toDayKey } from "@/utils/date";
import { formatMoney } from "@/utils/format";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";

const RECEIPT_TYPES = ["application/pdf", "image/png", "image/jpeg"];
const MAX_RECEIPT_MB = 10;

/** Records a received payment against a sent invoice. It counts toward the balance once verified. */
export function RecordPaymentModal({ open, onClose, invoiceId }) {
  const user = useRequiredUser();
  const run = useAction();
  const invoices = useCollection("invoices");
  const summaries = useInvoiceSummaries();
  const { client } = useLookups();
  const payable = useMemo(
    () => invoices.filter((i) => !["DRAFT", "CANCELLED"].includes(i.status) && (summaries.get(i.id)?.balance ?? 0) > 0),
    [invoices, summaries],
  );
  const [form, setForm] = useState(() => ({
    invoiceId: invoiceId ?? "",
    amount: invoiceId ? String(summaries.get(invoiceId)?.balance ?? "") : "",
    method: "BANK_TRANSFER",
    reference: "",
    receivedAt: toDayKey(new Date()),
    receiptName: "",
    note: "",
  }));
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const balance = summaries.get(form.invoiceId)?.balance ?? 0;

  const pickInvoice = (e) => {
    const id = e.target.value;
    setForm((f) => ({ ...f, invoiceId: id, amount: String(summaries.get(id)?.balance ?? "") }));
  };
  const pickReceipt = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!RECEIPT_TYPES.includes(file.type) || file.size > MAX_RECEIPT_MB * 1024 * 1024) {
      toast(`Receipts must be PDF, PNG or JPG under ${MAX_RECEIPT_MB} MB.`, "danger");
      e.target.value = "";
      return;
    }
    setForm((f) => ({ ...f, receiptName: file.name }));
  };
  const submit = (e) => {
    e.preventDefault();
    const input = { ...form, amount: Number(form.amount), receivedAt: new Date(`${form.receivedAt}T12:00:00`).toISOString() };
    if (run(() => recordPayment(user.id, input), "Payment recorded — awaiting verification").ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record payment"
      description="Payments count toward the invoice balance once verified."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={CreditCard} type="submit" form="record-payment-form">
            Record payment
          </Button>
        </>
      }
    >
      <form id="record-payment-form" onSubmit={submit}>
        <FormGrid columns={2}>
          <Field label="Invoice" required>
            {(id) => (
              <Select id={id} value={form.invoiceId} onChange={pickInvoice} required disabled={!!invoiceId}>
                <option value="">Select…</option>
                {payable.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.number} · {client.get(i.clientId)?.companyName} · {formatMoney(summaries.get(i.id)?.balance ?? 0)} due
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={`Amount (${SYSTEM_CONFIG.currency})`} required>
            {(id) => <Input id={id} type="number" min="1" step="0.01" max={balance || undefined} value={form.amount} onChange={set("amount")} required />}
          </Field>
          <Field label="Method">
            {(id) => (
              <Select id={id} value={form.method} onChange={set("method")}>
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Transaction reference" required>
            {(id) => <Input id={id} value={form.reference} onChange={set("reference")} placeholder="e.g. TRX-884512" required />}
          </Field>
          <Field label="Received on" required>
            {(id) => <Input id={id} type="date" value={form.receivedAt} onChange={set("receivedAt")} required />}
          </Field>
          <Field label="Receipt">{(id) => <Input id={id} type="file" accept={RECEIPT_TYPES.join(",")} onChange={pickReceipt} />}</Field>
        </FormGrid>
        <FormGrid columns={1}>
          <Field label="Note">{(id) => <Textarea id={id} rows={2} value={form.note} onChange={set("note")} />}</Field>
        </FormGrid>
      </form>
    </Modal>
  );
}
