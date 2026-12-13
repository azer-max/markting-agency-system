import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BadgeCheck, FolderOpen, HardDrive, Layers } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useVisibleFiles } from "@/hooks/useScopedData";
import { formatFileSize } from "@/utils/format";
import { FileBrowser } from "@/components/files/FileBrowser/FileBrowser";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";

/** Client-scoped file library. Users only see files for clients/tasks they're permitted to access. */
export default function FilesPage() {
  const { can } = usePermissions();
  const files = useVisibleFiles();
  const { client } = useLookups();
  const [params, setParams] = useSearchParams();
  const [clientId, setClientId] = useState("");

  const scoped = useMemo(() => files.filter((f) => !clientId || f.clientId === clientId), [files, clientId]);
  const clientIds = Array.from(new Set(files.map((f) => f.clientId)));
  const versions = scoped.reduce((acc, f) => acc + f.versions.length, 0);
  const storage = scoped.reduce((acc, f) => acc + f.versions.reduce((s, v) => s + v.sizeKb, 0), 0);
  const canUpload = can(P.FILES_UPLOAD) && can(P.TASKS_MANAGE) && clientId;

  const select = (id) => {
    const next = new URLSearchParams(params);
    next.set("file", id);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <PageHeader
        title="Files"
        description="Deliverables, source files, references, brand assets and documents"
        actions={
          <Select value={clientId} onChange={(e) => setClientId(e.target.value)} aria-label="Client">
            <option value="">All clients</option>
            {clientIds.map((id) => (
              <option key={id} value={id}>
                {client.get(id)?.companyName}
              </option>
            ))}
          </Select>
        }
      />
      <MetricGrid columns={4}>
        <MetricCard label="Files" value={scoped.length} icon={FolderOpen} />
        <MetricCard label="Versions" value={versions} icon={Layers} tone="violet" />
        <MetricCard label="Final deliverables" value={scoped.filter((f) => f.isFinal).length} icon={BadgeCheck} tone="success" />
        <MetricCard label="Storage" value={formatFileSize(storage)} icon={HardDrive} tone="neutral" hint="Signed URLs expire after 5 minutes" />
      </MetricGrid>
      <Panel>
        <FileBrowser
          files={scoped}
          showClient={!clientId}
          selectedId={params.get("file")}
          onSelect={select}
          uploadContext={canUpload ? { clientId, projectId: null, taskId: null, category: "DOCUMENT" } : undefined}
          canMarkFinal={() => can(P.TASKS_MANAGE)}
          emptyTitle="No files you can access yet"
        />
        {can(P.FILES_UPLOAD) && can(P.TASKS_MANAGE) && !clientId && <p className="subtle">Select a client to upload documents to its library.</p>}
      </Panel>
    </div>
  );
}
