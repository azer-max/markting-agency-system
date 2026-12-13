import { useMemo, useState } from "react";
import { BadgeCheck, FolderOpen } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useLookups } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { markFileFinal } from "@/services/file.service";
import { cx } from "@/utils/classNames";
import { formatShortDate } from "@/utils/date";
import { FilePreview, fileIcon } from "@/components/files/FilePreview/FilePreview";
import { FileUploader } from "@/components/files/FileUploader/FileUploader";
import { VersionHistory } from "@/components/files/VersionHistory/VersionHistory";
import { Button } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import { SearchInput } from "@/components/ui/SearchInput/SearchInput";
import { EmptyState } from "@/components/ui/States/States";
import "./FileBrowser.css";

export const FILE_CATEGORY_LABELS = {
  DELIVERABLE: "Deliverables",
  SOURCE: "Source files",
  REFERENCE: "References",
  BRAND: "Brand assets",
  DOCUMENT: "Documents",
  RECEIPT: "Receipts",
};

export function FileBrowser({ files, uploadContext, canMarkFinal, selectedId, onSelect, showClient, emptyTitle = "No files yet" }) {
  const user = useRequiredUser();
  const run = useAction();
  const { client } = useLookups();
  const [localId, setLocalId] = useState(null);
  const [versionId, setVersionId] = useState();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");

  const filtered = useMemo(
    () =>
      files
        .filter((f) => (!category || f.category === category) && (!query || f.name.toLowerCase().includes(query.toLowerCase())))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [files, category, query],
  );
  const currentId = selectedId ?? localId;
  const active = filtered.find((f) => f.id === currentId) ?? filtered[0];
  const version = active?.versions.find((v) => v.id === versionId);

  const select = (id) => {
    setVersionId(undefined);
    if (onSelect) onSelect(id);
    else setLocalId(id);
  };

  return (
    <div className="file-browser">
      <div className="file-browser__side">
        {uploadContext && <FileUploader compact context={uploadContext} label="Upload — matching names create a new version" />}
        <div className="file-browser__filters">
          <SearchInput value={query} onChange={setQuery} placeholder="Search files" />
          <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="">All types</option>
            {Object.keys(FILE_CATEGORY_LABELS).map((c) => (
              <option key={c} value={c}>
                {FILE_CATEGORY_LABELS[c]}
              </option>
            ))}
          </Select>
        </div>
        {filtered.length === 0 ? (
          <EmptyState compact icon={FolderOpen} title={files.length ? "No files match" : emptyTitle} />
        ) : (
          <ul className="file-browser__list" aria-label="Files">
            {filtered.map((f) => {
              const Icon = fileIcon(f.kind);
              const latest = f.versions[f.versions.length - 1];
              return (
                <li key={f.id}>
                  <button type="button" className={cx("file-browser__item", f.id === active?.id && "is-active")} onClick={() => select(f.id)} aria-current={f.id === active?.id}>
                    <Icon size={16} aria-hidden />
                    <span className="file-browser__meta">
                      <span className="truncate">{f.name}</span>
                      <span className="subtle truncate">
                        {showClient && `${client.get(f.clientId)?.companyName} · `}
                        {FILE_CATEGORY_LABELS[f.category]} · {formatShortDate(f.updatedAt)}
                      </span>
                    </span>
                    <span className="mono subtle">{latest?.label}</span>
                    {f.isFinal && <BadgeCheck size={14} className="text-success" aria-label="Final" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="file-browser__main">
        {active ? (
          <>
            <FilePreview file={active} version={version} height={320} />
            <div className="file-browser__row">
              <h4 className="file-browser__heading">Version history · {active.versions.length}</h4>
              {canMarkFinal?.(active) && !active.isFinal && active.category === "DELIVERABLE" && (
                <Button size="sm" variant="secondary" icon={BadgeCheck} onClick={() => run(() => markFileFinal(user.id, active.id), "Marked as final")}>
                  Mark final
                </Button>
              )}
            </div>
            <VersionHistory file={active} selectedId={version?.id ?? active.versions[active.versions.length - 1]?.id} onSelect={setVersionId} />
          </>
        ) : (
          <EmptyState icon={FolderOpen} title="Select a file" description="Previews, versions and signed download links appear here." />
        )}
      </div>
    </div>
  );
}
