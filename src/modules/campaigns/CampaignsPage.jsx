import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Megaphone, Plus } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { CAMPAIGN_STATUSES } from "@/config/statuses";
import { PLATFORMS } from "@/config/taskTypes";
import { useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useVisibleCampaigns } from "@/hooks/useScopedData";
import { globalModals } from "@/lib/ui/globalModals";
import { formatCompactMoney } from "@/utils/format";
import { CampaignTable } from "@/components/campaigns/CampaignTable/CampaignTable";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { Button } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { SearchInput } from "@/components/ui/SearchInput/SearchInput";
import { EmptyState } from "@/components/ui/States/States";
import { CampaignDetail } from "./components/CampaignDetail/CampaignDetail";

export default function CampaignsPage() {
  const { can } = usePermissions();
  const [params, setParams] = useSearchParams();
  const campaigns = useVisibleCampaigns();
  const { client } = useLookups();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [platform, setPlatform] = useState("");

  const selectedId = params.get("campaign");
  const selected = campaigns.find((c) => c.id === selectedId);
  const select = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set("campaign", id);
    else next.delete("campaign");
    setParams(next);
  };

  const filtered = campaigns.filter(
    (c) =>
      (!status || c.status === status) &&
      (!platform || c.platforms.includes(platform)) &&
      (!query || `${c.name} ${c.objective} ${client.get(c.clientId)?.companyName}`.toLowerCase().includes(query.toLowerCase())),
  );
  const live = campaigns.filter((c) => c.status === "LIVE");
  const budget = live.reduce((acc, c) => acc + c.budget, 0);
  const onTarget = live.filter((c) => c.kpiTarget && c.kpiActual / c.kpiTarget >= 0.6).length;

  return (
    <div className="page">
      <PageHeader
        title="Campaigns"
        description={`${live.length} live · ${campaigns.length} total`}
        actions={
          can(P.CAMPAIGNS_MANAGE) && (
            <Button variant="primary" icon={Plus} onClick={() => globalModals.open({ kind: "createCampaign" })}>
              New campaign
            </Button>
          )
        }
      />
      <MetricGrid columns={4}>
        <MetricCard label="Live campaigns" value={live.length} icon={Megaphone} />
        <MetricCard label="Live budget" value={formatCompactMoney(budget)} tone="violet" />
        <MetricCard label="KPI on pace" value={`${onTarget}/${live.length}`} tone="success" hint="≥ 60% of target" />
        <MetricCard label="Planned" value={campaigns.filter((c) => c.status === "PLANNED" || c.status === "DRAFT").length} tone="info" />
      </MetricGrid>
      <div className="toolbar">
        <SearchInput className="toolbar__search" value={query} onChange={setQuery} placeholder="Search campaigns, objectives, clients…" label="Search campaigns" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          {Object.entries(CAMPAIGN_STATUSES).map(([k, m]) => (
            <option key={k} value={k}>
              {m.label}
            </option>
          ))}
        </Select>
        <Select value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Platform">
          <option value="">All platforms</option>
          {Object.entries(PLATFORMS).map(([k, m]) => (
            <option key={k} value={k}>
              {m.label}
            </option>
          ))}
        </Select>
      </div>
      {campaigns.length === 0 ? (
        <EmptyState icon={Megaphone} title="No campaigns yet" description="Campaigns you own or work on appear here." />
      ) : (
        <Panel flush>
          <CampaignTable campaigns={filtered} onOpen={(c) => select(c.id)} />
        </Panel>
      )}
      <CampaignDetail campaign={selected} onClose={() => select(null)} />
    </div>
  );
}
