import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Receipt } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { createInvoice } from "@/services/finance.service";
import { addDays, toDayKey } from "@/utils/date";
import { LineItemsEditor, newLineItem } from "@/components/forms/LineItemsEditor/LineItemsEditor";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";

export function CreateInvoiceModal({ onClose, defaults = {} }) {
  const user = useRequiredUser();
  const run = useAction();
  const navigate = useNavigate();
  const clients = useCollection("clients");
  const projects = useCollection("projects");

  const [clientId, setClientId] = useState(defaults.clientId ?? clients[0]?.id ?? "");
  const client = clients.find((c) => c.id === clientId);
  const [projectId, setProjectId] = useState(defaults.projectId ?? "");
  const [dueDate, setDueDate] = useState(toDayKey(addDays(new Date(), client?.paymentTermsDays ?? 30)));
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([newLineItem(client?.monthlyRetainer ? "Monthly retainer" : "")]);

  const submit = (e) => {
    e.preventDefault();
    const result = run(
      () => createInvoice(user.id, { clientId, projectId: projectId || null, items, notes, dueDate: new Date(dueDate).toISOString() }),
      "Invoice created as draft",
    );
    if (result.ok) {
      onClose();
      navigate(`/invoices/${result.value.id}`);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Create invoice"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={Receipt} type="submit" form="create-invoice-form" disabled={!clientId}>
            Save draft
          </Button>
        </>
      }
    >
      <form id="create-invoice-form" onSubmit={submit}>
        <FormGrid columns={3}>
          <Field label="Client" required>
            {(id) => (
              <Select
                id={id}
                value={clientId}
                onChange={(e) => {
                  const next = clients.find((c) => c.id === e.target.value);
                  setClientId(e.target.value);
                  setProjectId("");
                  setDueDate(toDayKey(addDays(new Date(), next?.paymentTermsDays ?? 30)));
                }}
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Project">
            {(id) => (
              <Select id={id} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">—</option>
                {projects
                  .filter((p) => p.clientId === clientId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
          <Field label="Due date" hint={client ? `Client terms: ${client.paymentTermsDays} days` : undefined}>
            {(id) => <Input id={id} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />}
          </Field>
        </FormGrid>
        <LineItemsEditor items={items} onChange={setItems} />
        <FormGrid columns={1}>
          <Field label="Notes">{(id) => <Textarea id={id} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
        </FormGrid>
      </form>
    </Modal>
  );
}
