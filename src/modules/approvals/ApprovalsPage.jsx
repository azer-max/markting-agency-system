import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCheck } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { sortByUrgency, useVisibleTasks } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { ApprovalQueue } from "./components/ApprovalQueue/ApprovalQueue";
import { ReviewPane } from "./components/ReviewPane/ReviewPane";

const QUEUES = {
  internal: { label: "Internal review", test: (t) => t.approvalStatus === "PENDING_INTERNAL" },
  client: { label: "Client review", test: (t) => t.approvalStatus === "PENDING_CLIENT" },
  revisions: { label: "Revisions", test: (t) => t.approvalStatus === "CHANGES_REQUESTED" || t.status === "REVISION" },
  approved: { label: "Approved", test: (t) => t.approvalStatus === "APPROVED" && t.deliverableStage !== "DELIVERED" },
};

/** Account-manager review desk: queue of submitted work and a full review pane. */
export default function ApprovalsPage() {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const tasks = useVisibleTasks();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const [queue, setQueue] = useState("internal");
  const [onlyMine, setOnlyMine] = useState(false);

  const scoped = useMemo(() => tasks.filter((t) => !onlyMine || t.reviewerId === user.id), [tasks, onlyMine, user.id]);
  const lists = useMemo(() => Object.fromEntries(Object.entries(QUEUES).map(([k, q]) => [k, sortByUrgency(scoped.filter(q.test), now)])), [scoped, now]);

  const selectedId = params.get("item");
  const list = lists[queue];
  const selected = scoped.find((t) => t.id === selectedId) ?? list[0] ?? null;
  const select = (id) => {
    const next = new URLSearchParams(params);
    next.set("item", id);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <PageHeader
        title="Approvals"
        description={`${lists.internal.length} awaiting internal review · ${lists.client.length} with clients · ${lists.revisions.length} in revision`}
        actions={
          can(P.TASKS_VIEW_ALL) && (
            <Tabs
              variant="segmented"
              ariaLabel="Reviewer scope"
              value={onlyMine ? "mine" : "all"}
              onChange={(v) => setOnlyMine(v === "mine")}
              items={[
                { key: "all", label: "All reviews" },
                { key: "mine", label: "Assigned to me" },
              ]}
            />
          )
        }
      />
      <Tabs ariaLabel="Approval queues" value={queue} onChange={setQueue} items={Object.entries(QUEUES).map(([key, q]) => ({ key, label: q.label, count: lists[key].length }))} />
      <div className="workspace-layout">
        <ApprovalQueue tasks={list} selectedId={selected?.id} onSelect={select} emptyTitle={`Nothing in ${QUEUES[queue].label.toLowerCase()}`} />
        {selected ? <ReviewPane key={selected.id} task={selected} /> : <EmptyState icon={CheckCheck} title="All caught up" description="Submitted work waiting for review will appear here." />}
      </div>
    </div>
  );
}
