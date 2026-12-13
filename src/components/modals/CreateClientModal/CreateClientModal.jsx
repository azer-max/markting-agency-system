import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2 } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { SYSTEM_CONFIG } from "@/config/system";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { roleHasPermission } from "@/lib/auth/permissions";
import { createClient } from "@/services/client.service";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";

export function CreateClientModal({ onClose }) {
  const user = useRequiredUser();
  const run = useAction();
  const navigate = useNavigate();
  const employees = useCollection("employees");
  const managers = employees.filter((e) => roleHasPermission(e.role, P.APPROVALS_SEND_TO_CLIENT) && e.role !== "OWNER");

  const [form, setForm] = useState({
    companyName: "",
    companyType: "Private company",
    industry: "",
    website: "",
    email: "",
    phone: "",
    country: "Egypt",
    city: "Cairo",
    accountManagerId: managers[0]?.id ?? user.id,
    contractType: "RETAINER",
    monthlyRetainer: 0,
    paymentTermsDays: 30,
    contactName: "",
    contactEmail: "",
  });
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = (e) => {
    e.preventDefault();
    const result = run(() => createClient(user.id, form), `${form.companyName} added`);
    if (result.ok) {
      onClose();
      navigate(`/clients/${result.value.id}`);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Add client"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={Building2} type="submit" form="create-client-form" disabled={!form.companyName.trim()}>
            Add client
          </Button>
        </>
      }
    >
      <form id="create-client-form" onSubmit={submit}>
        <FormGrid columns={3}>
          <Field label="Company name" required>
            {(id) => <Input id={id} value={form.companyName} onChange={(e) => set("companyName", e.target.value)} />}
          </Field>
          <Field label="Industry">{(id) => <Input id={id} value={form.industry} onChange={(e) => set("industry", e.target.value)} placeholder="e.g. FMCG" />}</Field>
          <Field label="Company type">{(id) => <Input id={id} value={form.companyType} onChange={(e) => set("companyType", e.target.value)} />}</Field>
          <Field label="Website">{(id) => <Input id={id} value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://" />}</Field>
          <Field label="Email">{(id) => <Input id={id} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />}</Field>
          <Field label="Phone">{(id) => <Input id={id} value={form.phone} onChange={(e) => set("phone", e.target.value)} />}</Field>
          <Field label="Country">{(id) => <Input id={id} value={form.country} onChange={(e) => set("country", e.target.value)} />}</Field>
          <Field label="City">{(id) => <Input id={id} value={form.city} onChange={(e) => set("city", e.target.value)} />}</Field>
          <Field label="Account manager">
            {(id) => (
              <Select id={id} value={form.accountManagerId} onChange={(e) => set("accountManagerId", e.target.value)}>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Primary contact">{(id) => <Input id={id} value={form.contactName} onChange={(e) => set("contactName", e.target.value)} />}</Field>
          <Field label="Contact email">{(id) => <Input id={id} type="email" value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />}</Field>
          <Field label="Contract type">
            {(id) => (
              <Select id={id} value={form.contractType} onChange={(e) => set("contractType", e.target.value)}>
                <option value="RETAINER">Retainer</option>
                <option value="PROJECT">Project</option>
                <option value="HYBRID">Hybrid</option>
              </Select>
            )}
          </Field>
          <Field label={`Monthly retainer (${SYSTEM_CONFIG.currency})`}>
            {(id) => <Input id={id} type="number" min={0} step={1000} value={form.monthlyRetainer} onChange={(e) => set("monthlyRetainer", Number(e.target.value))} />}
          </Field>
          <Field label="Payment terms (days)">
            {(id) => <Input id={id} type="number" min={0} value={form.paymentTermsDays} onChange={(e) => set("paymentTermsDays", Number(e.target.value))} />}
          </Field>
        </FormGrid>
      </form>
    </Modal>
  );
}
