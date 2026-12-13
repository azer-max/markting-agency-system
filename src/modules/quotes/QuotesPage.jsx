import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, FileText, Hourglass, Percent, Plus } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { QUOTE_STATUSES } from "@/config/statuses";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useVisibleClientIds } from "@/hooks/useScopedData";
import { globalModals } from "@/lib/ui/globalModals";
import { documentTotals } from "@/services/engines";
import { formatShortDate } from "@/utils/date";
import { formatCompactMoney, formatMoney, formatPercent } from "@/utils/format";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Button } from "@/components/ui/Button/Button";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { Tabs } from "@/components/ui/Tabs/Tabs";

const OPEN = ["SENT", "CHANGES_REQUESTED"];
const WON = ["APPROVED", "CONVERTED"];

export default function QuotesPage() {
  const { can } = usePermissions();
  const navigate = useNavigate();
  const allQuotes = useCollection("quotes");
  const visibleClients = useVisibleClientIds();
  const { client, employee } = useLookups();
  const [params, setParams] = useSearchParams();

  const quotes = useMemo(
    () => allQuotes.filter((q) => visibleClients === "all" || visibleClients.has(q.clientId)).map((q) => ({ ...q, total: documentTotals(q.items).total })),
    [allQuotes, visibleClients],
  );
  const status = params.get("status") ?? "";
  const filtered = quotes.filter((q) => !status || q.status === status);
  const sum = (list) => list.reduce((acc, q) => acc + q.total, 0);
  const decided = quotes.filter((q) => [...WON, "REJECTED"].includes(q.status));
  const winRate = decided.length ? decided.filter((q) => WON.includes(q.status)).length / decided.length : 0;
  const setStatus = (s) => {
    const next = new URLSearchParams(params);
    if (s) next.set("status", s);
    else next.delete("status");
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <PageHeader
        title="Quotes"
        description="Proposals with shareable client approval links"
        actions={
          can(P.QUOTES_MANAGE) && (
            <Button variant="primary" icon={Plus} onClick={() => globalModals.open({ kind: "createQuote" })}>
              New quote
            </Button>
          )
        }
      />
      <MetricGrid columns={4}>
        <MetricCard label="Open pipeline" value={formatCompactMoney(sum(quotes.filter((q) => OPEN.includes(q.status))))} icon={Hourglass} hint={`${quotes.filter((q) => OPEN.includes(q.status)).length} awaiting client`} />
        <MetricCard label="Won" value={formatCompactMoney(sum(quotes.filter((q) => WON.includes(q.status))))} icon={CheckCircle2} tone="success" />
        <MetricCard label="Win rate" value={formatPercent(winRate)} icon={Percent} tone="violet" hint={`${decided.length} decided`} />
        <MetricCard label="Drafts" value={quotes.filter((q) => q.status === "DRAFT").length} icon={FileText} tone="neutral" />
      </MetricGrid>
      <Tabs
        ariaLabel="Quote status"
        value={status || "all"}
        onChange={(s) => setStatus(s === "all" ? "" : s)}
        items={[
          { key: "all", label: "All", count: quotes.length },
          ...Object.entries(QUOTE_STATUSES).map(([key, s]) => ({ key, label: s.label, count: quotes.filter((q) => q.status === key).length || undefined })),
        ]}
      />
      <Panel flush>
        <DataTable
          rows={filtered}
          getRowId={(q) => q.id}
          onRowClick={(q) => navigate(`/quotes/${q.id}`)}
          caption="Quotes"
          emptyTitle="No quotes here"
          initialSort={{ key: "issued", dir: "desc" }}
          columns={[
            { key: "number", header: "Quote", primary: true, sortValue: (q) => q.number, render: (q) => <span className="mono">{q.number}</span> },
            { key: "title", header: "Title", sortValue: (q) => q.title, render: (q) => <strong>{q.title}</strong> },
            { key: "client", header: "Client", sortValue: (q) => client.get(q.clientId)?.companyName ?? "", render: (q) => client.get(q.clientId)?.companyName },
            { key: "owner", header: "Owner", hideOnMobile: true, render: (q) => <span className="muted">{employee.get(q.createdById)?.name}</span> },
            { key: "issued", header: "Issued", sortValue: (q) => q.issueDate, render: (q) => formatShortDate(q.issueDate) },
            { key: "valid", header: "Valid until", hideOnMobile: true, sortValue: (q) => q.validUntil ?? "", render: (q) => (q.validUntil ? formatShortDate(q.validUntil) : "—") },
            { key: "total", header: "Total", align: "right", sortValue: (q) => q.total, render: (q) => <span className="mono">{formatMoney(q.total)}</span> },
            { key: "status", header: "Status", sortValue: (q) => q.status, render: (q) => <StatusBadge map={QUOTE_STATUSES} value={q.status} /> },
          ]}
        />
      </Panel>
    </div>
  );
}
