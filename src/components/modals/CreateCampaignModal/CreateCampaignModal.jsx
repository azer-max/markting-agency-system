import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Megaphone } from "lucide-react";
import { PLATFORMS, PLATFORM_KEYS } from "@/config/taskTypes";
import { SYSTEM_CONFIG } from "@/config/system";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { createCampaign } from "@/services/client.service";
import { addDays, toDayKey } from "@/utils/date";
import { cx } from "@/utils/classNames";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";
import "./CreateCampaignModal.css";

export function CreateCampaignModal({ onClose, defaults = {} }) {
  const user = useRequiredUser();
  const run = useAction();
  const navigate = useNavigate();
  const clients = useCollection("clients");
  const projects = useCollection("projects");
  const employees = useCollection("employees");

  const [form, setForm] = useState({
    name: "",
    clientId: defaults.clientId ?? clients[0]?.id ?? "",
    projectId: defaults.projectId ?? null,
    objective: "",
    platforms: ["INSTAGRAM"],
    budget: 0,
    startDate: toDayKey(new Date()),
    endDate: toDayKey(addDays(new Date(), 30)),
    targetAudience: "",
    kpi: "Reach",
    kpiTarget: 0,
    ownerId: user.id,
  });
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const togglePlatform = (p) => set("platforms", form.platforms.includes(p) ? form.platforms.filter((x) => x !== p) : [...form.platforms, p]);

  const submit = (e) => {
    e.preventDefault();
    const result = run(() => createCampaign(user.id, form), "Campaign created");
    if (result.ok) {
      onClose();
      navigate(`/campaigns?campaign=${result.value.id}`);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Create campaign"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={Megaphone} type="submit" form="create-campaign-form" disabled={!form.name.trim()}>
            Create campaign
          </Button>
        </>
      }
    >
      <form id="create-campaign-form" onSubmit={submit}>
        <FormGrid columns={2}>
          <Field label="Campaign name" required>
            {(id) => <Input id={id} value={form.name} onChange={(e) => set("name", e.target.value)} />}
          </Field>
          <Field label="Objective">
            {(id) => <Input id={id} value={form.objective} onChange={(e) => set("objective", e.target.value)} placeholder="Awareness, leads, sales…" />}
          </Field>
          <Field label="Client" required>
            {(id) => (
              <Select id={id} value={form.clientId} onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value, projectId: null }))}>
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
              <Select id={id} value={form.projectId ?? ""} onChange={(e) => set("projectId", e.target.value || null)}>
                <option value="">No project</option>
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
          <Field label="Owner">
            {(id) => (
              <Select id={id} value={form.ownerId} onChange={(e) => set("ownerId", e.target.value)}>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={`Budget (${SYSTEM_CONFIG.currency})`}>
            {(id) => <Input id={id} type="number" min={0} value={form.budget} onChange={(e) => set("budget", Number(e.target.value))} />}
          </Field>
          <Field label="Start date">{(id) => <Input id={id} type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />}</Field>
          <Field label="End date">{(id) => <Input id={id} type="date" value={form.endDate} onChange={(e) => set("endDate", e.target.value)} />}</Field>
          <Field label="Target audience">{(id) => <Input id={id} value={form.targetAudience} onChange={(e) => set("targetAudience", e.target.value)} />}</Field>
          <FormGrid columns={2}>
            <Field label="KPI">{(id) => <Input id={id} value={form.kpi} onChange={(e) => set("kpi", e.target.value)} />}</Field>
            <Field label="Target">{(id) => <Input id={id} type="number" min={0} value={form.kpiTarget} onChange={(e) => set("kpiTarget", Number(e.target.value))} />}</Field>
          </FormGrid>
        </FormGrid>
        <fieldset className="campaign-platforms">
          <legend>Platforms</legend>
          {PLATFORM_KEYS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={form.platforms.includes(p)}
              className={cx("campaign-platforms__chip", form.platforms.includes(p) && "is-on")}
              onClick={() => togglePlatform(p)}
            >
              {PLATFORMS[p].label}
            </button>
          ))}
        </fieldset>
      </form>
    </Modal>
  );
}
