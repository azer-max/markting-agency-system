import { useMemo, useState } from "react";
import { CONTENT_BLOCKS, CONTENT_BLOCK_LABELS } from "@/config/taskTypes";
import { useCollection } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { canEditTask } from "@/lib/auth/taskAccess";
import { ApprovalPanel } from "@/components/approvals/ApprovalPanel/ApprovalPanel";
import { CommentThread } from "@/components/comments/CommentThread/CommentThread";
import { FilePreview } from "@/components/files/FilePreview/FilePreview";
import { VersionHistory } from "@/components/files/VersionHistory/VersionHistory";
import { TaskBrief } from "@/components/tasks/TaskBrief/TaskBrief";
import { TaskChecklist } from "@/components/tasks/TaskChecklist/TaskChecklist";
import { TaskHeader } from "@/components/tasks/TaskHeader/TaskHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { Select } from "@/components/ui/Field/Field";
import "./ReviewPane.css";

/** Brief, requirements, submitted file/copy, comments and review actions with history. */
export function ReviewPane({ task }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const files = useCollection("files");
  const deliverables = useMemo(() => files.filter((f) => f.taskId === task.id && f.category === "DELIVERABLE").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [files, task.id]);
  const [fileId, setFileId] = useState(deliverables[0]?.id);
  const [versionId, setVersionId] = useState();
  const file = deliverables.find((f) => f.id === fileId) ?? deliverables[0];
  const version = file?.versions.find((v) => v.id === versionId);
  const copy = CONTENT_BLOCKS.filter((b) => task.content[b]);

  return (
    <div className="workspace-layout__main">
      <Panel>
        <TaskHeader task={task} />
      </Panel>
      <div className="workspace-split">
        <div className="stack">
          <Panel
            title="Submitted work"
            actions={
              deliverables.length > 1 && (
                <Select
                  aria-label="Deliverable file"
                  value={file?.id}
                  onChange={(e) => {
                    setFileId(e.target.value);
                    setVersionId(undefined);
                  }}
                >
                  {deliverables.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </Select>
              )
            }
          >
            {file ? (
              <div className="review-pane__file">
                <FilePreview file={file} version={version} height={340} />
                <VersionHistory file={file} selectedId={version?.id ?? file.versions[file.versions.length - 1]?.id} onSelect={setVersionId} />
              </div>
            ) : copy.length ? (
              <div className="review-pane__copy">
                {copy.map((b) => (
                  <article key={b}>
                    <h4>{CONTENT_BLOCK_LABELS[b]}</h4>
                    <p>{task.content[b]}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="subtle">No deliverable file or copy has been attached yet.</p>
            )}
          </Panel>
          <Panel title="Brief & requirements">
            <div className="stack">
              <TaskBrief task={task} />
              <TaskChecklist task={task} editable={canEditTask(user, task, can)} />
            </div>
          </Panel>
          <Panel title="Comments">
            <CommentThread taskId={task.id} />
          </Panel>
        </div>
        <Panel title="Review">
          <ApprovalPanel task={task} />
        </Panel>
      </div>
    </div>
  );
}
