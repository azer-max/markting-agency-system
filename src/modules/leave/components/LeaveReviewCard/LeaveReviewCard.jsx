import { useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { LEAVE_TYPES } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useCollection, useLookups } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { useTaskDrawer } from "@/hooks/useInsights";
import { checkLeaveConflicts } from "@/services/engines";
import { reviewLeave } from "@/services/people.service";
import { formatDateTime, formatShortDate } from "@/utils/date";
import { NoteModal } from "@/components/approvals/NoteModal/NoteModal";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { LeaveConflictBadge, leaveWorkingDays } from "@/components/people/LeaveTable/LeaveTable";
import { PersonLabel } from "@/components/ui/Avatar/Avatar";
import { Badge } from "@/components/ui/Badge/Badge";
import { Button } from "@/components/ui/Button/Button";
import "./LeaveReviewCard.css";

/** Pending request with a live delivery-impact check (tasks, deadlines, meetings, overlapping absences). */
export function LeaveReviewCard({ request, canReview }) {
  const user = useRequiredUser();
  const run = useAction();
  const drawer = useTaskDrawer();
  const tasks = useCollection("tasks");
  const meetings = useCollection("meetings");
  const leave = useCollection("leaveRequests");
  const { employee } = useLookups();
  const [rejecting, setRejecting] = useState(false);
  const person = employee.get(request.employeeId);

  const conflicts = useMemo(() => checkLeaveConflicts(request.employeeId, request.startDate, request.endDate, { tasks, meetings }), [request, tasks, meetings]);
  const overlapping = leave.filter(
    (l) =>
      l.id !== request.id &&
      l.status === "APPROVED" &&
      l.startDate <= request.endDate &&
      l.endDate >= request.startDate &&
      employee.get(l.employeeId)?.departmentId === person?.departmentId,
  );
  const affected = conflicts.items.filter((i) => i.inRange || i.isEmergency);

  return (
    <article className="leave-review">
      <header className="leave-review__head">
        <PersonLabel id={request.employeeId} name={person?.name ?? "Unknown"} subtitle={person?.title} />
        <StatusBadge map={LEAVE_TYPES} value={request.type} />
      </header>
      <p className="leave-review__dates">
        <strong className="mono">
          {formatShortDate(request.startDate)} → {formatShortDate(request.endDate)}
        </strong>
        <span className="subtle"> · {leaveWorkingDays(request)} working days · requested {formatDateTime(request.createdAt)}</span>
      </p>
      {request.reason && <p className="leave-review__reason">“{request.reason}”</p>}

      <div className="leave-review__impact">
        <LeaveConflictBadge conflicts={conflicts} />
        {overlapping.length > 0 && (
          <Badge tone="warning">
            {overlapping.length} teammate{overlapping.length > 1 ? "s" : ""} already off: {overlapping.map((l) => employee.get(l.employeeId)?.name).join(", ")}
          </Badge>
        )}
      </div>
      {affected.length > 0 && (
        <ul className="leave-review__tasks" aria-label="Affected tasks">
          {affected.slice(0, 5).map((i) => (
            <li key={i.taskId}>
              <button type="button" onClick={() => drawer.open(i.taskId)}>
                <span className="truncate">{i.title}</span>
                <span className={i.isEmergency ? "mono text-emergency" : "mono subtle"}>{i.isEmergency ? "Emergency" : `due ${formatShortDate(i.dueAt)}`}</span>
              </button>
            </li>
          ))}
          {affected.length > 5 && <li className="subtle">+{affected.length - 5} more</li>}
        </ul>
      )}

      {canReview && request.employeeId !== user.id && (
        <footer className="leave-review__actions">
          <Button variant="ghost" icon={X} onClick={() => setRejecting(true)}>
            Reject
          </Button>
          <Button variant="primary" icon={Check} onClick={() => run(() => reviewLeave(user.id, request.id, "APPROVED"), "Leave approved")}>
            Approve
          </Button>
        </footer>
      )}
      <NoteModal
        open={rejecting}
        title="Reject leave request"
        description={`${person?.name ?? "The employee"} will be notified with your reason.`}
        label="Reason"
        confirmLabel="Reject"
        tone="danger"
        required
        onClose={() => setRejecting(false)}
        onConfirm={(note) => run(() => reviewLeave(user.id, request.id, "REJECTED", note), "Leave rejected").ok}
      />
    </article>
  );
}
