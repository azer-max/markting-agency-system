import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { PRIORITIES, PRIORITY_ORDER } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { requestRevision } from "@/services/approval.service";
import { addHours, toInputDateTime } from "@/utils/date";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";

const REASONS = ["Brand guidelines", "Copy changes", "Visual direction", "Technical / sizing", "Client feedback", "Missing element", "Other"];

export function RevisionModal({ task, open, onClose, source }) {
  const user = useRequiredUser();
  const run = useAction();
  const [reason, setReason] = useState(REASONS[0]);
  const [comment, setComment] = useState("");
  const [priority, setPriority] = useState(task.priority === "LOW" ? "NORMAL" : task.priority);
  const [deadline, setDeadline] = useState(() => toInputDateTime(addHours(new Date(), Math.max(2, Math.round(task.slaHours / 2)))));

  const submit = (e) => {
    e.preventDefault();
    const result = run(
      () => requestRevision(user.id, task.id, { reason, comment, priority, deadline: new Date(deadline).toISOString(), source }),
      `Revision #${task.revisionCount + 1} requested`,
    );
    if (result.ok) {
      setComment("");
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={source === "CLIENT" ? "Record client changes" : "Request revision"}
      description={`${task.title} · this will be revision #${task.revisionCount + 1}`}
      tone="warning"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={RotateCcw} type="submit" form="revision-form" disabled={!comment.trim()}>
            Request revision
          </Button>
        </>
      }
    >
      <form id="revision-form" onSubmit={submit}>
        <FormGrid columns={1}>
          <Field label="Reason" required>
            {(id) => (
              <Select id={id} value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Comment" required hint="Be specific — the creator sees this as the revision brief.">
            {(id) => (
              <Textarea
                id={id}
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="e.g. Logo needs more breathing room; use the approved hero shot."
              />
            )}
          </Field>
          <FormGrid columns={2}>
            <Field label="Priority">
              {(id) => (
                <Select id={id} value={priority} onChange={(e) => setPriority(e.target.value)}>
                  {PRIORITY_ORDER.map((p) => (
                    <option key={p} value={p}>
                      {PRIORITIES[p].label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="New deadline" required>
              {(id) => <Input id={id} type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />}
            </Field>
          </FormGrid>
        </FormGrid>
      </form>
    </Modal>
  );
}
