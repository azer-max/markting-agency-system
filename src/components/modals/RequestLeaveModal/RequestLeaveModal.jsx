import { useMemo, useState } from "react";
import { AlertTriangle, CalendarOff, CheckCircle2 } from "lucide-react";
import { LEAVE_TYPES } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { hasLeaveConflicts } from "@/services/engines";
import { leaveConflictsFor, requestLeave } from "@/services/people.service";
import { addDays, formatDateTime, toDayKey } from "@/utils/date";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";
import "./RequestLeaveModal.css";

/** Leave request with a live delivery-conflict check before submission. */
export function RequestLeaveModal({ onClose }) {
  const user = useRequiredUser();
  const run = useAction();
  const [type, setType] = useState("ANNUAL");
  const [startDate, setStartDate] = useState(toDayKey(addDays(new Date(), 7)));
  const [endDate, setEndDate] = useState(toDayKey(addDays(new Date(), 8)));
  const [reason, setReason] = useState("");

  const conflicts = useMemo(() => (startDate && endDate && endDate >= startDate ? leaveConflictsFor(user.id, startDate, endDate) : null), [user.id, startDate, endDate]);
  const flagged = conflicts && hasLeaveConflicts(conflicts);

  const submit = (e) => {
    e.preventDefault();
    if (run(() => requestLeave(user.id, { type, startDate, endDate, reason }), "Leave request submitted").ok) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Request leave"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={CalendarOff} type="submit" form="request-leave-form">
            Submit request
          </Button>
        </>
      }
    >
      <form id="request-leave-form" onSubmit={submit} className="request-leave">
        <FormGrid columns={3}>
          <Field label="Leave type">
            {(id) => (
              <Select id={id} value={type} onChange={(e) => setType(e.target.value)}>
                {Object.keys(LEAVE_TYPES).map((t) => (
                  <option key={t} value={t}>
                    {LEAVE_TYPES[t].label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Start date" required>
            {(id) => <Input id={id} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />}
          </Field>
          <Field label="End date" required>
            {(id) => <Input id={id} type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />}
          </Field>
        </FormGrid>
        <FormGrid columns={1}>
          <Field label="Reason">{(id) => <Textarea id={id} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
        </FormGrid>

        {conflicts && (
          <div className="request-leave__check" data-tone={flagged ? "warning" : "success"}>
            <p className="request-leave__title">
              {flagged ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
              {flagged ? "Delivery conflicts — HR and your manager will be warned" : "No delivery conflicts in this period"}
            </p>
            <div className="request-leave__stats">
              <span>
                <strong>{conflicts.activeTasks}</strong> active tasks
              </span>
              <span>
                <strong>{conflicts.deadlines}</strong> deadlines
              </span>
              <span>
                <strong>{conflicts.emergencyTasks}</strong> emergency
              </span>
              <span>
                <strong>{conflicts.meetings}</strong> meetings
              </span>
            </div>
            {conflicts.items.filter((i) => i.inRange).length > 0 && (
              <ul className="request-leave__items">
                {conflicts.items
                  .filter((i) => i.inRange)
                  .slice(0, 5)
                  .map((i) => (
                    <li key={i.taskId}>
                      {i.title} <span className="subtle">· due {formatDateTime(i.dueAt)}</span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
