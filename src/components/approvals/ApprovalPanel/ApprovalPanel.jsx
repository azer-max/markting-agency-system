import { useMemo, useState } from "react";
import { Check, PackageCheck, RotateCcw, Send, X } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { APPROVAL_STATUSES } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { useNow } from "@/hooks/useNow";
import { approve, markDelivered, reject, sendToClient } from "@/services/approval.service";
import { formatDateTime, formatRelative } from "@/utils/date";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Badge } from "@/components/ui/Badge/Badge";
import { Button } from "@/components/ui/Button/Button";
import { NoteModal } from "../NoteModal/NoteModal";
import { RevisionModal } from "../RevisionModal/RevisionModal";
import "./ApprovalPanel.css";

const ACTION_LABEL = {
  SUBMITTED: { label: "Submitted for review", tone: "primary" },
  APPROVED: { label: "Approved internally", tone: "success" },
  REVISION_REQUESTED: { label: "Revision requested", tone: "warning" },
  REJECTED: { label: "Rejected", tone: "danger" },
  SENT_TO_CLIENT: { label: "Sent to client", tone: "violet" },
  CLIENT_APPROVED: { label: "Client approved", tone: "success" },
  CLIENT_CHANGES: { label: "Client requested changes", tone: "warning" },
  DELIVERED: { label: "Delivered", tone: "info" },
};

/** Review actions + full approval history for a task. */
export function ApprovalPanel({ task, showHistory = true }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const now = useNow();
  const { employee } = useLookups();
  const events = useCollection("approvalEvents");
  const revisions = useCollection("revisions");
  const [modal, setModal] = useState(null);

  const history = useMemo(() => events.filter((e) => e.taskId === task.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [events, task.id]);
  const openRevisions = revisions.filter((r) => r.taskId === task.id && !r.resolvedAt);

  const canReview = can(P.APPROVALS_REVIEW);
  const canSend = can(P.APPROVALS_SEND_TO_CLIENT);
  const status = task.approvalStatus;
  const awaitingInternal = status === "PENDING_INTERNAL";
  const awaitingClient = status === "PENDING_CLIENT";
  const approved = status === "APPROVED" && task.deliverableStage !== "DELIVERED";

  return (
    <div className="approval-panel">
      <div className="approval-panel__status">
        <StatusBadge map={APPROVAL_STATUSES} value={status} />
        <Badge tone={task.revisionCount > 2 ? "danger" : task.revisionCount > 0 ? "warning" : "neutral"} icon={RotateCcw}>
          {task.revisionCount} revision{task.revisionCount === 1 ? "" : "s"}
        </Badge>
      </div>

      {openRevisions.map((r) => (
        <div key={r.id} className="approval-panel__open-revision" data-tone="warning">
          <strong>
            Revision #{r.number} · {r.reason}
          </strong>
          <p>{r.comment}</p>
          <span className="subtle">
            Requested by {employee.get(r.requestedById)?.name} · due {formatDateTime(r.deadline)} · {r.source === "CLIENT" ? "Client feedback" : "Internal"}
          </span>
        </div>
      ))}

      {canReview && (awaitingInternal || awaitingClient || approved) && (
        <div className="approval-panel__actions">
          {awaitingInternal && (
            <>
              <Button variant="success" icon={Check} onClick={() => run(() => approve(user.id, task.id), "Approved")}>
                Approve
              </Button>
              <Button variant="secondary" icon={RotateCcw} onClick={() => setModal("revision")}>
                Request revision
              </Button>
              <Button variant="ghost" icon={X} onClick={() => setModal("reject")}>
                Reject
              </Button>
              {canSend && (
                <Button variant="secondary" icon={Send} onClick={() => run(() => sendToClient(user.id, task.id), "Sent to client")}>
                  Send to client
                </Button>
              )}
            </>
          )}
          {awaitingClient && (
            <>
              <Button variant="success" icon={Check} onClick={() => run(() => approve(user.id, task.id, "Approved by client"), "Client approval recorded")}>
                Client approved
              </Button>
              <Button variant="secondary" icon={RotateCcw} onClick={() => setModal("clientChanges")}>
                Client requested changes
              </Button>
            </>
          )}
          {approved && (
            <>
              {canSend && task.approvalStatus === "APPROVED" && !history.some((h) => h.action === "CLIENT_APPROVED" || h.action === "SENT_TO_CLIENT") && (
                <Button variant="secondary" icon={Send} onClick={() => run(() => sendToClient(user.id, task.id), "Sent to client")}>
                  Send to client
                </Button>
              )}
              <Button variant="primary" icon={PackageCheck} onClick={() => run(() => markDelivered(user.id, task.id), "Marked as delivered")}>
                Mark delivered
              </Button>
            </>
          )}
        </div>
      )}

      {showHistory && (
        <ol className="approval-panel__history" aria-label="Approval history">
          {history.length === 0 && <li className="subtle">No review activity yet.</li>}
          {history.map((e) => (
            <li key={e.id} className="approval-panel__event" data-tone={ACTION_LABEL[e.action].tone}>
              <span className="approval-panel__dot" aria-hidden />
              <div>
                <p>
                  <strong>{ACTION_LABEL[e.action].label}</strong> <span className="muted">by {employee.get(e.actorId)?.name ?? "Unknown"}</span>
                </p>
                {e.note && <p className="approval-panel__note">{e.note}</p>}
                <span className="subtle approval-panel__time" title={formatDateTime(e.createdAt)}>
                  {formatRelative(e.createdAt, now)}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}

      <RevisionModal
        task={task}
        open={modal === "revision" || modal === "clientChanges"}
        source={modal === "clientChanges" ? "CLIENT" : "INTERNAL"}
        onClose={() => setModal(null)}
      />
      <NoteModal
        open={modal === "reject"}
        title="Reject deliverable"
        description="The task returns to the creator's queue. Rejections are logged."
        label="Reason"
        confirmLabel="Reject"
        tone="danger"
        required
        onClose={() => setModal(null)}
        onConfirm={(note) => run(() => reject(user.id, task.id, note), "Deliverable rejected").ok}
      />
    </div>
  );
}
