import { Paperclip } from "lucide-react";
import { APPROVAL_STATUSES } from "@/config/statuses";
import { PLATFORMS, TASK_TYPES } from "@/config/taskTypes";
import { useCollection, useLookups } from "@/hooks/useData";
import { getSignedUrl } from "@/services/file.service";
import { formatDateTime } from "@/utils/date";
import { CommentThread } from "@/components/comments/CommentThread/CommentThread";
import { fileIcon } from "@/components/files/FilePreview/FilePreview";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";
import "./ContentContext.css";

/** Delivery details, attachments and discussion for the selected content task. */
export function ContentContext({ task }) {
  const files = useCollection("files").filter((f) => f.taskId === task.id || (f.clientId === task.clientId && f.category === "BRAND"));
  const { employee, campaign } = useLookups();

  return (
    <>
      <Panel title="Delivery">
        <DefinitionList
          columns={1}
          items={[
            { label: "Campaign", value: task.campaignId ? campaign.get(task.campaignId)?.name : "—" },
            { label: "Content type", value: TASK_TYPES[task.type].label },
            { label: "Platform", value: task.platform ? PLATFORMS[task.platform].label : "—" },
            { label: "Publish date", value: task.publishAt ? formatDateTime(task.publishAt) : "—" },
            { label: "Reviewer", value: (task.reviewerId && employee.get(task.reviewerId)?.name) || "—" },
            { label: "Approval", value: <StatusBadge map={APPROVAL_STATUSES} value={task.approvalStatus} /> },
          ]}
        />
      </Panel>
      <Panel title="Attachments" icon={Paperclip}>
        {files.length === 0 ? (
          <p className="subtle">No attachments.</p>
        ) : (
          <ul className="content-context__files">
            {files.map((f) => {
              const Icon = fileIcon(f.kind);
              const latest = f.versions[f.versions.length - 1];
              return (
                <li key={f.id}>
                  <Icon size={14} aria-hidden />
                  <a href={getSignedUrl(f.id, latest.id)} onClick={(e) => e.preventDefault()} className="truncate" title="Signed link (expires in 5 minutes)">
                    {f.name}
                  </a>
                  <span className="subtle mono">{latest.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      <Panel title="Comments">
        <CommentThread taskId={task.id} />
      </Panel>
    </>
  );
}
