import { CAMPAIGN_STATUSES } from "@/config/statuses";
import { PLATFORMS } from "@/config/taskTypes";
import { useLookups } from "@/hooks/useData";
import { formatShortDate } from "@/utils/date";
import { formatCompactMoney, formatNumber } from "@/utils/format";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { ProgressBar } from "@/components/ui/Progress/Progress";

export function CampaignTable({ campaigns, onOpen, hideClient }) {
  const { client, employee } = useLookups();
  return (
    <DataTable
      rows={campaigns}
      getRowId={(c) => c.id}
      onRowClick={onOpen}
      caption="Campaigns"
      emptyTitle="No campaigns"
      columns={[
        { key: "name", header: "Campaign", primary: true, sortValue: (c) => c.name, render: (c) => <strong>{c.name}</strong> },
        ...(hideClient
          ? []
          : [{ key: "client", header: "Client", sortValue: (c) => client.get(c.clientId)?.companyName ?? "", render: (c) => client.get(c.clientId)?.companyName }]),
        { key: "objective", header: "Objective", hideOnMobile: true, render: (c) => <span className="muted">{c.objective}</span> },
        { key: "platforms", header: "Platforms", hideOnMobile: true, render: (c) => <span className="muted">{c.platforms.map((p) => PLATFORMS[p].short).join(" · ")}</span> },
        { key: "budget", header: "Budget", align: "right", sortValue: (c) => c.budget, render: (c) => <span className="mono">{formatCompactMoney(c.budget)}</span> },
        {
          key: "kpi",
          header: "KPI",
          width: "160px",
          render: (c) => (
            <span style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <span className="subtle" style={{ fontSize: "var(--text-xs)" }}>
                {c.kpi}: {formatNumber(c.kpiActual)} / {formatNumber(c.kpiTarget)}
              </span>
              <ProgressBar value={c.kpiTarget ? c.kpiActual / c.kpiTarget : 0} size="sm" tone="success" />
            </span>
          ),
        },
        { key: "dates", header: "Dates", sortValue: (c) => c.startDate, render: (c) => `${formatShortDate(c.startDate)} – ${formatShortDate(c.endDate)}` },
        { key: "owner", header: "Owner", hideOnMobile: true, render: (c) => <Avatar id={c.ownerId} name={employee.get(c.ownerId)?.name ?? "?"} size="xs" /> },
        { key: "status", header: "Status", sortValue: (c) => c.status, render: (c) => <StatusBadge map={CAMPAIGN_STATUSES} value={c.status} /> },
      ]}
    />
  );
}
