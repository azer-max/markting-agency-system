import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FolderPlus } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { PRIORITIES, PRIORITY_ORDER } from "@/config/statuses";
import { SYSTEM_CONFIG } from "@/config/system";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { roleHasPermission } from "@/lib/auth/permissions";
import { createProject } from "@/services/client.service";
import { addDays, toDayKey } from "@/utils/date";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";

export function CreateProjectModal({ onClose, defaults = {} }) {
  const user = useRequiredUser();
  const run = useAction();
  const navigate = useNavigate();
  const clients = useCollection("clients");
  const employees = useCollection("employees");
  const pms = employees.filter((e) => roleHasPermission(e.role, P.PROJECTS_MANAGE) && e.role !== "OWNER");
  const ams = employees.filter((e) => roleHasPermission(e.role, P.APPROVALS_SEND_TO_CLIENT) && e.role !== "OWNER");
  const initialClient = clients.find((c) => c.id === defaults.clientId) ?? clients[0];

  const [form, setForm] = useState({
    name: "",
    clientId: initialClient?.id ?? "",
    projectManagerId: pms[0]?.id ?? user.id,
    accountManagerId: initialClient?.accountManagerId ?? ams[0]?.id ?? user.id,
    startDate: toDayKey(new Date()),
    endDate: toDayKey(addDays(new Date(), 45)),
    budget: 0,
    revenue: 0,
    estimatedCost: 0,
    priority: "NORMAL",
    description: "",
  });
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = (e) => {
    e.preventDefault();
    const result = run(() => createProject(user.id, form), "Project created");
    if (result.ok) {
      onClose();
      navigate(`/projects/${result.value.id}`);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Create project"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={FolderPlus} type="submit" form="create-project-form" disabled={!form.name.trim() || !form.clientId}>
            Create project
          </Button>
        </>
      }
    >
      <form id="create-project-form" onSubmit={submit}>
        <FormGrid columns={2}>
          <Field label="Project name" required>
            {(id) => <Input id={id} value={form.name} onChange={(e) => set("name", e.target.value)} />}
          </Field>
          <Field label="Client" required>
            {(id) => (
              <Select
                id={id}
                value={form.clientId}
                onChange={(e) => {
                  const client = clients.find((c) => c.id === e.target.value);
                  setForm((f) => ({ ...f, clientId: e.target.value, accountManagerId: client?.accountManagerId ?? f.accountManagerId }));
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
          <Field label="Project manager">
            {(id) => (
              <Select id={id} value={form.projectManagerId} onChange={(e) => set("projectManagerId", e.target.value)}>
                {pms.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Account manager">
            {(id) => (
              <Select id={id} value={form.accountManagerId} onChange={(e) => set("accountManagerId", e.target.value)}>
                {ams.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Start date">{(id) => <Input id={id} type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />}</Field>
          <Field label="End date">{(id) => <Input id={id} type="date" value={form.endDate} onChange={(e) => set("endDate", e.target.value)} />}</Field>
          <Field label={`Revenue (${SYSTEM_CONFIG.currency})`}>
            {(id) => (
              <Input
                id={id}
                type="number"
                min={0}
                value={form.revenue}
                onChange={(e) => setForm((f) => ({ ...f, revenue: Number(e.target.value), budget: Number(e.target.value) }))}
              />
            )}
          </Field>
          <Field label={`Estimated cost (${SYSTEM_CONFIG.currency})`}>
            {(id) => <Input id={id} type="number" min={0} value={form.estimatedCost} onChange={(e) => set("estimatedCost", Number(e.target.value))} />}
          </Field>
          <Field label="Priority">
            {(id) => (
              <Select id={id} value={form.priority} onChange={(e) => set("priority", e.target.value)}>
                {PRIORITY_ORDER.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITIES[p].label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </FormGrid>
        <FormGrid columns={1}>
          <Field label="Description">{(id) => <Textarea id={id} rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} />}</Field>
        </FormGrid>
      </form>
    </Modal>
  );
}
