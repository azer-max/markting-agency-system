import { useMemo, useState } from "react";
import { Lock } from "lucide-react";
import { useActivityLogs, useCollection } from "@/hooks/useData";
import { ActivityTimeline } from "@/components/activity/ActivityTimeline/ActivityTimeline";
import { Button } from "@/components/ui/Button/Button";
import { Input, Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { SearchInput } from "@/components/ui/SearchInput/SearchInput";

const PAGE = 150;

/** Read-only audit trail. The activity service only appends; there is no edit or delete path. */
export default function ActivityPage() {
  const logs = useActivityLogs();
  const employees = useCollection("employees");
  const clients = useCollection("clients");
  const [query, setQuery] = useState("");
  const [actorId, setActorId] = useState("");
  const [entityType, setEntityType] = useState("");
  const [clientId, setClientId] = useState("");
  const [from, setFrom] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const entityTypes = useMemo(() => Array.from(new Set(logs.map((l) => l.entityType))).sort(), [logs]);
  const filtered = useMemo(
    () =>
      logs.filter(
        (l) =>
          (!query || `${l.summary} ${l.action}`.toLowerCase().includes(query.toLowerCase())) &&
          (!actorId || (actorId === "system" ? !l.actorId : l.actorId === actorId)) &&
          (!entityType || l.entityType === entityType) &&
          (!clientId || l.clientId === clientId) &&
          (!from || l.createdAt.slice(0, 10) >= from),
      ),
    [logs, query, actorId, entityType, clientId, from],
  );

  return (
    <div className="page">
      <PageHeader
        title="Activity"
        description={`${filtered.length} of ${logs.length} events`}
        meta={
          <span className="subtle">
            <Lock size={12} aria-hidden /> Immutable audit log
          </span>
        }
      />
      <div className="toolbar">
        <SearchInput className="toolbar__search" value={query} onChange={setQuery} placeholder="Search events…" label="Search activity" />
        <Select value={actorId} onChange={(e) => setActorId(e.target.value)} aria-label="Actor">
          <option value="">Anyone</option>
          <option value="system">System / client</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </Select>
        <Select value={entityType} onChange={(e) => setEntityType(e.target.value)} aria-label="Record type">
          <option value="">All records</option>
          {entityTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
        <Select value={clientId} onChange={(e) => setClientId(e.target.value)} aria-label="Client">
          <option value="">All clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.companyName}
            </option>
          ))}
        </Select>
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
      </div>
      <Panel>
        <ActivityTimeline logs={filtered} limit={limit} emptyTitle="No events match these filters" />
        {filtered.length > limit && (
          <Button variant="ghost" onClick={() => setLimit((l) => l + PAGE)}>
            Load {Math.min(PAGE, filtered.length - limit)} older events
          </Button>
        )}
      </Panel>
    </div>
  );
}
