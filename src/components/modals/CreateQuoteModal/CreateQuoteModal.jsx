import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileSignature } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { createQuote } from "@/services/finance.service";
import { addDays, toDayKey } from "@/utils/date";
import { LineItemsEditor, newLineItem } from "@/components/forms/LineItemsEditor/LineItemsEditor";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";

export function CreateQuoteModal({ onClose, defaults = {} }) {
  const user = useRequiredUser();
  const run = useAction();
  const navigate = useNavigate();
  const clients = useCollection("clients");
  const projects = useCollection("projects");

  const [title, setTitle] = useState("");
  const [clientId, setClientId] = useState(defaults.clientId ?? clients[0]?.id ?? "");
  const [projectId, setProjectId] = useState(defaults.projectId ?? "");
  const [validUntil, setValidUntil] = useState(toDayKey(addDays(new Date(), 14)));
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([newLineItem()]);

  const submit = (e) => {
    e.preventDefault();
    const result = run(
      () => createQuote(user.id, { title, clientId, projectId: projectId || null, items, validUntil: new Date(validUntil).toISOString(), notes }),
      "Quote created as draft",
    );
    if (result.ok) {
      onClose();
      navigate(`/quotes/${result.value.id}`);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Create quote"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={FileSignature} type="submit" form="create-quote-form" disabled={!title.trim()}>
            Save draft
          </Button>
        </>
      }
    >
      <form id="create-quote-form" onSubmit={submit}>
        <FormGrid columns={2}>
          <Field label="Title" required>
            {(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Q1 social retainer" />}
          </Field>
          <Field label="Valid until">{(id) => <Input id={id} type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />}</Field>
          <Field label="Client" required>
            {(id) => (
              <Select
                id={id}
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setProjectId("");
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
        </FormGrid>
        <LineItemsEditor items={items} onChange={setItems} />
        <FormGrid columns={1}>
          <Field label="Notes for client">{(id) => <Textarea id={id} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
        </FormGrid>
      </form>
    </Modal>
  );
}
