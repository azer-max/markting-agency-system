import { useMemo, useState } from "react";
import { BadgeCheck } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { canUploadToTask } from "@/lib/auth/taskAccess";
import { markFileFinal } from "@/services/file.service";
import { FilePreview, fileIcon } from "@/components/files/FilePreview/FilePreview";
import { FileUploader } from "@/components/files/FileUploader/FileUploader";
import { VersionHistory } from "@/components/files/VersionHistory/VersionHistory";
import { Button } from "@/components/ui/Button/Button";
import { cx } from "@/utils/classNames";
import "./TaskFiles.css";

const CATEGORY_LABEL = {
  DELIVERABLE: "Deliverables",
  SOURCE: "Source files",
  REFERENCE: "References",
  BRAND: "Brand assets",
  DOCUMENT: "Documents",
  RECEIPT: "Receipts",
};

export function TaskFiles({ task }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const all = useCollection("files");
  const files = useMemo(() => all.filter((f) => f.taskId === task.id || (f.clientId === task.clientId && f.category === "BRAND")), [all, task]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedVersion, setSelectedVersion] = useState();
  const active = files.find((f) => f.id === selectedFile) ?? files.find((f) => f.category === "DELIVERABLE") ?? files[0];
  const version = active?.versions.find((v) => v.id === selectedVersion);
  const canWrite = canUploadToTask(user, task, can);

  const groups = Object.keys(CATEGORY_LABEL)
    .map((cat) => ({ cat, files: files.filter((f) => f.category === cat) }))
    .filter((g) => g.files.length);

  return (
    <div className="task-files">
      {canWrite && (
        <FileUploader
          compact
          context={{ clientId: task.clientId, projectId: task.projectId, taskId: task.id, category: "DELIVERABLE" }}
          label="Upload deliverable — same name creates a new version"
        />
      )}

      {active ? (
        <>
          <FilePreview file={active} version={version} />
          <div className="task-files__layout">
            <div>
              {groups.map((g) => (
                <div key={g.cat} className="task-files__group">
                  <h4 className="task-files__heading">{CATEGORY_LABEL[g.cat]}</h4>
                  <ul className="task-files__list">
                    {g.files.map((f) => {
                      const Icon = fileIcon(f.kind);
                      return (
                        <li key={f.id}>
                          <button
                            type="button"
                            className={cx("task-files__item", f.id === active.id && "is-active")}
                            onClick={() => {
                              setSelectedFile(f.id);
                              setSelectedVersion(undefined);
                            }}
                          >
                            <Icon size={14} aria-hidden />
                            <span className="truncate">{f.name}</span>
                            <span className="subtle mono">{f.versions[f.versions.length - 1]?.label}</span>
                            {f.isFinal && <BadgeCheck size={14} className="text-success" aria-label="Final" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
            <div>
              <div className="task-files__row">
                <h4 className="task-files__heading">Version history</h4>
                {canWrite && !active.isFinal && active.category === "DELIVERABLE" && (
                  <Button size="sm" variant="ghost" icon={BadgeCheck} onClick={() => run(() => markFileFinal(user.id, active.id), "Marked as final")}>
                    Mark final
                  </Button>
                )}
              </div>
              <VersionHistory file={active} selectedId={version?.id ?? active.versions[active.versions.length - 1]?.id} onSelect={setSelectedVersion} />
            </div>
          </div>
        </>
      ) : (
        <p className="subtle">No files yet. Upload the first version above.</p>
      )}
    </div>
  );
}
