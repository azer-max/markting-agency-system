import { useMemo, useState } from "react";
import { Send } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useCollection, useLookups } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { useNow } from "@/hooks/useNow";
import { addComment } from "@/services/task.service";
import { formatRelative } from "@/utils/date";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Button } from "@/components/ui/Button/Button";
import "./CommentThread.css";

export function CommentThread({ taskId }) {
  const user = useRequiredUser();
  const all = useCollection("taskComments");
  const { employee } = useLookups();
  const now = useNow();
  const run = useAction();
  const [body, setBody] = useState("");
  const comments = useMemo(() => all.filter((c) => c.taskId === taskId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)), [all, taskId]);

  const submit = (e) => {
    e.preventDefault();
    if (run(() => addComment(user.id, taskId, body)).ok) setBody("");
  };

  return (
    <div className="comments">
      {comments.length === 0 && <p className="subtle comments__empty">No comments yet. Start the conversation.</p>}
      <ul className="comments__list">
        {comments.map((c) => {
          const author = employee.get(c.authorId);
          return (
            <li key={c.id} className="comments__item">
              <Avatar id={c.authorId} name={author?.name ?? "?"} size="sm" />
              <div className="comments__bubble">
                <div className="comments__meta">
                  <strong>{author?.name}</strong>
                  <span className="subtle">{formatRelative(c.createdAt, now)}</span>
                </div>
                <p className="comments__body">{c.body}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <form className="comments__composer" onSubmit={submit}>
        <Avatar id={user.id} name={user.name} size="sm" />
        <textarea
          className="input input--textarea comments__input"
          rows={2}
          value={body}
          placeholder="Write a comment… (⌘/Ctrl + Enter to send)"
          aria-label="Comment"
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(e);
          }}
        />
        <Button type="submit" variant="primary" size="sm" icon={Send} disabled={!body.trim()} aria-label="Send comment" />
      </form>
    </div>
  );
}
