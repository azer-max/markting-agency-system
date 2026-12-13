import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarOff, Inbox, List, Plus, UserRound } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { LEAVE_STATUSES } from "@/config/statuses";
import { useCollection } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { globalModals } from "@/lib/ui/globalModals";
import { LeaveTable } from "@/components/people/LeaveTable/LeaveTable";
import { Button } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { LeaveReviewCard } from "./components/LeaveReviewCard/LeaveReviewCard";

export default function LeavePage() {
  const user = useRequiredUser();
  const { can, canAny } = usePermissions();
  const leave = useCollection("leaveRequests");
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("");

  const canReview = can(P.LEAVE_APPROVE);
  const canAll = canAny([P.LEAVE_VIEW_ALL, P.LEAVE_APPROVE]);
  const pending = useMemo(() => leave.filter((l) => l.status === "PENDING").sort((a, b) => a.startDate.localeCompare(b.startDate)), [leave]);
  const mine = useMemo(() => leave.filter((l) => l.employeeId === user.id), [leave, user.id]);

  const views = [
    ...(canAll
      ? [
          { key: "pending", label: "Pending", icon: Inbox, count: pending.length },
          { key: "all", label: "All requests", icon: List },
        ]
      : []),
    ...(can(P.LEAVE_REQUEST) ? [{ key: "mine", label: "My leave", icon: UserRound, count: mine.filter((l) => l.status === "PENDING").length || undefined }] : []),
  ];
  const view = views.some((v) => v.key === params.get("view")) ? params.get("view") : views[0]?.key;
  const setView = (v) => {
    const next = new URLSearchParams(params);
    next.set("view", v);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <PageHeader
        title="Leave"
        description={canAll ? `${pending.length} pending · conflicts checked against tasks, deadlines and meetings` : "Request time off and track decisions"}
        actions={
          can(P.LEAVE_REQUEST) && (
            <Button variant="primary" icon={Plus} onClick={() => globalModals.open({ kind: "requestLeave" })}>
              Request leave
            </Button>
          )
        }
      />
      {views.length > 1 && <Tabs ariaLabel="Leave view" value={view} onChange={setView} items={views} />}

      {view === "pending" &&
        (pending.length === 0 ? (
          <EmptyState icon={CalendarOff} title="No pending requests" description="New requests appear here with their delivery impact." />
        ) : (
          <div className="card-grid">
            {pending.map((l) => (
              <LeaveReviewCard key={l.id} request={l} canReview={canReview} />
            ))}
          </div>
        ))}

      {view === "all" && (
        <div className="stack">
          <div className="toolbar">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
              <option value="">All statuses</option>
              {Object.entries(LEAVE_STATUSES).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
          <Panel flush>
            <LeaveTable requests={leave.filter((l) => !status || l.status === status)} />
          </Panel>
        </div>
      )}

      {view === "mine" && (
        <Panel title="My requests" flush>
          <LeaveTable requests={mine} showEmployee={false} emptyTitle="You haven't requested leave yet" />
        </Panel>
      )}
    </div>
  );
}
