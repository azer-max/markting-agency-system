import { useEffect, useState } from "react";
import { Check, Save } from "lucide-react";
import { CONTENT_BLOCKS, CONTENT_BLOCK_LABELS } from "@/config/taskTypes";
import { useAction } from "@/hooks/useAction";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { canEditTask } from "@/lib/auth/taskAccess";
import { saveContentBlock } from "@/services/task.service";
import { cx } from "@/utils/classNames";
import { Button } from "@/components/ui/Button/Button";
import { Panel } from "@/components/ui/Panel/Panel";
import "./WritingBlocks.css";

const PLACEHOLDER = {
  hooks: "One hook per line. Lead with tension, curiosity or a bold claim…",
  script: "SCENE 1 — VISUAL / VO\n…",
  caption: "Caption copy, CTA and hashtags…",
  post: "Long-form post copy…",
  ad: "Primary text\nHeadline\nDescription\nCTA",
  calendar: "Date — Platform — Format — Topic — Status",
  concept: "Big idea, insight and execution summary…",
  angles: "List of creative angles to test…",
};

const countWords = (text) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** Tabbed writing editor; each block is saved on the task's content record. */
export function WritingBlocks({ task }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const editable = canEditTask(user, task, can) && task.status !== "COMPLETED";
  const [block, setBlock] = useState(() => CONTENT_BLOCKS.find((b) => task.content[b]) ?? "hooks");
  const [draft, setDraft] = useState(task.content[block] ?? "");
  const saved = task.content[block] ?? "";
  const dirty = draft !== saved;

  useEffect(() => setDraft(task.content[block] ?? ""), [block, task.id]);

  const save = () => dirty && run(() => saveContentBlock(user.id, task.id, block, draft), `${CONTENT_BLOCK_LABELS[block]} saved`);
  const switchBlock = (next) => {
    if (dirty && editable) run(() => saveContentBlock(user.id, task.id, block, draft));
    setBlock(next);
  };

  return (
    <Panel flush className="writing-blocks">
      <div className="writing-blocks__tabs" role="tablist" aria-label="Writing blocks">
        {CONTENT_BLOCKS.map((b) => (
          <button key={b} type="button" role="tab" aria-selected={b === block} className={cx("writing-blocks__tab", b === block && "is-active")} onClick={() => switchBlock(b)}>
            {CONTENT_BLOCK_LABELS[b]}
            {task.content[b] && <span className="writing-blocks__dot" aria-label="Has content" />}
          </button>
        ))}
      </div>
      <textarea
        className="writing-blocks__editor"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => editable && save()}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "s") {
            e.preventDefault();
            save();
          }
        }}
        placeholder={editable ? PLACEHOLDER[block] : "Nothing written yet."}
        readOnly={!editable}
        aria-label={`${CONTENT_BLOCK_LABELS[block]} editor`}
        spellCheck
      />
      <footer className="writing-blocks__footer">
        <span className="subtle mono">
          {countWords(draft)} words · {draft.length} chars
        </span>
        <span className="toolbar__spacer" />
        {editable ? (
          dirty ? (
            <Button size="sm" variant="primary" icon={Save} onClick={save}>
              Save <span className="writing-blocks__kbd">⌘S</span>
            </Button>
          ) : (
            <span className="writing-blocks__saved">
              <Check size={13} /> Saved
            </span>
          )
        ) : (
          <span className="subtle">Read only</span>
        )}
      </footer>
    </Panel>
  );
}
