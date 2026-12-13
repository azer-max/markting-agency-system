import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { PRIORITIES, PRIORITY_ORDER } from "@/config/statuses";
import { PLATFORMS, PLATFORM_KEYS, TASK_TYPES, TASK_TYPE_KEYS } from "@/config/taskTypes";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { useTaskDrawer } from "@/hooks/useInsights";
import { isTaskOpen } from "@/services/engines";
import { createTask } from "@/services/task.service";
import { addHours, toInputDateTime } from "@/utils/date";
import { AssigneePicker } from "@/components/tasks/AssigneePicker/AssigneePicker";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";

export function CreateTaskModal({ onClose, defaults = {} }) {
  const user = useRequiredUser();
  const run = useAction();
  const { open } = useTaskDrawer();
  const clients = useCollection("clients");
  const projects = useCollection("projects");
  const campaigns = useCollection("campaigns");
  const tasks = useCollection("tasks");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [clientId, setClientId] = useState(defaults.clientId ?? clients.find((c) => c.status === "ACTIVE")?.id ?? "");
  const [projectId, setProjectId] = useState(defaults.projectId ?? "");
  const [campaignId, setCampaignId] = useState(defaults.campaignId ?? "");
  const [type, setType] = useState("STATIC_DESIGN");
  const [priority, setPriorityValue] = useState("NORMAL");
  const [assigneeId, setAssigneeId] = useState(defaults.assigneeId ?? null);
  const [dueAt, setDueAt] = useState(() => toInputDateTime(addHours(new Date(), TASK_TYPES.STATIC_DESIGN.slaHours)));
  const [dependsOn, setDependsOn] = useState("");
  const [platform, setPlatform] = useState("");

  const clientProjects = useMemo(() => projects.filter((p) => p.clientId === clientId && p.status !== "CANCELLED"), [projects, clientId]);
  const clientCampaigns = useMemo(
    () => campaigns.filter((c) => c.clientId === clientId && (!projectId || c.projectId === projectId || !c.projectId)),
    [campaigns, clientId, projectId],
  );
  const dependencyOptions = useMemo(() => tasks.filter((t) => t.clientId === clientId && (!projectId || t.projectId === projectId) && isTaskOpen(t)), [tasks, clientId, projectId]);

  const submit = (e) => {
    e.preventDefault();
    const result = run(
      () =>
        createTask(user.id, {
          title,
          description,
          clientId,
          projectId: projectId || null,
          campaignId: campaignId || null,
          type,
          priority,
          assigneeId,
          dueAt: new Date(dueAt).toISOString(),
          dependsOn: dependsOn ? [dependsOn] : [],
          platform: platform || null,
        }),
      "Task created",
    );
    if (result.ok) {
      onClose();
      open(result.value.id);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Create task"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={Plus} type="submit" form="create-task-form" disabled={!title.trim() || !clientId}>
            Create task
          </Button>
        </>
      }
    >
      <form id="create-task-form" onSubmit={submit}>
        <FormGrid columns={1}>
          <Field label="Title" required>
            {(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Ramadan teaser — static carousel" autoFocus />}
          </Field>
        </FormGrid>
        <FormGrid columns={3}>
          <Field label="Client" required>
            {(id) => (
              <Select
                id={id}
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setProjectId("");
                  setCampaignId("");
                  setDependsOn("");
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
                <option value="">No project</option>
                {clientProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Campaign">
            {(id) => (
              <Select id={id} value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
                <option value="">No campaign</option>
                {clientCampaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Task type" hint={`Standard SLA ${TASK_TYPES[type].slaHours}h`}>
            {(id) => (
              <Select
                id={id}
                value={type}
                onChange={(e) => {
                  const next = e.target.value;
                  setType(next);
                  setDueAt(toInputDateTime(addHours(new Date(), TASK_TYPES[next].slaHours)));
                }}
              >
                {TASK_TYPE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {TASK_TYPES[k].label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Priority">
            {(id) => (
              <Select id={id} value={priority} onChange={(e) => setPriorityValue(e.target.value)}>
                {PRIORITY_ORDER.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITIES[p].label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Assignee" hint="People on leave can't be selected">
            {(id) => <AssigneePicker id={id} value={assigneeId} onChange={setAssigneeId} />}
          </Field>
          <Field label="Due" hint={dependsOn ? "Recalculated from the actual handoff" : undefined}>
            {(id) => <Input id={id} type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />}
          </Field>
          <Field label="Depends on">
            {(id) => (
              <Select id={id} value={dependsOn} onChange={(e) => setDependsOn(e.target.value)}>
                <option value="">No dependency</option>
                {dependencyOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} · {t.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Platform">
            {(id) => (
              <Select id={id} value={platform} onChange={(e) => setPlatform(e.target.value)}>
                <option value="">—</option>
                {PLATFORM_KEYS.map((p) => (
                  <option key={p} value={p}>
                    {PLATFORMS[p].label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </FormGrid>
        <FormGrid columns={1}>
          <Field label="Brief">
            {(id) => (
              <Textarea id={id} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Objective, key message, references, required sizes…" />
            )}
          </Field>
        </FormGrid>
      </form>
    </Modal>
  );
}
