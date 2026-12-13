import { useState } from "react";
import { Plus } from "lucide-react";
import { SYSTEM_CONFIG } from "@/config/system";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { createExpense } from "@/services/finance.service";
import { EXPENSE_CATEGORY_LABELS } from "@/types";
import { toDayKey } from "@/utils/date";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";

const EMPTY = () => ({ category: "PRODUCTION", description: "", vendor: "", amount: "", date: toDayKey(new Date()), clientId: "", projectId: "" });

/** Direct expenses (linked to a client/project) feed project profitability; unlinked ones count as overhead. */
export function ExpenseModal({ open, onClose }) {
  const user = useRequiredUser();
  const run = useAction();
  const clients = useCollection("clients");
  const projects = useCollection("projects");
  const [form, setForm] = useState(EMPTY);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const input = {
      ...form,
      amount: Number(form.amount),
      date: new Date(`${form.date}T12:00:00`).toISOString(),
      clientId: form.clientId || null,
      projectId: form.projectId || null,
    };
    if (run(() => createExpense(user.id, input), "Expense submitted for approval").ok) {
      setForm(EMPTY());
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Submit expense"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={Plus} type="submit" form="expense-form">
            Submit
          </Button>
        </>
      }
    >
      <form id="expense-form" onSubmit={submit}>
        <FormGrid columns={2}>
          <Field label="Description" required>
            {(id) => <Input id={id} value={form.description} onChange={set("description")} required />}
          </Field>
          <Field label="Vendor">{(id) => <Input id={id} value={form.vendor} onChange={set("vendor")} />}</Field>
          <Field label="Category">
            {(id) => (
              <Select id={id} value={form.category} onChange={set("category")}>
                {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={`Amount (${SYSTEM_CONFIG.currency})`} required>
            {(id) => <Input id={id} type="number" min="1" step="0.01" value={form.amount} onChange={set("amount")} required />}
          </Field>
          <Field label="Date" required>
            {(id) => <Input id={id} type="date" value={form.date} onChange={set("date")} required />}
          </Field>
          <Field label="Client (direct cost)">
            {(id) => (
              <Select id={id} value={form.clientId} onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value, projectId: "" }))}>
                <option value="">Overhead — no client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {form.clientId && (
            <Field label="Project">
              {(id) => (
                <Select id={id} value={form.projectId} onChange={set("projectId")}>
                  <option value="">No specific project</option>
                  {projects
                    .filter((p) => p.clientId === form.clientId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </Select>
              )}
            </Field>
          )}
        </FormGrid>
      </form>
    </Modal>
  );
}
