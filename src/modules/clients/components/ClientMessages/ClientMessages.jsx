import { useMemo, useState } from "react";
import { Lock, MessageSquare, Send } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useCollection, useLookups } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { useTaskDrawer } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { addComment } from "@/services/task.service";
import { formatRelative } from "@/utils/date";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Badge } from "@/components/ui/Badge/Badge";
import { Button } from "@/components/ui/Button/Button";
import { Field, Select, Textarea } from "@/components/ui/Field/Field";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import "./ClientMessages.css";

/** Client communication log: every comment on this client's deliverables, with client-facing filter. */
export function ClientMessages({ tasks }) {
  const user = useRequiredUser();
  const comments = useCollection("taskComments");
  const { employee } = useLookups();
  const drawer = useTaskDrawer();
  const now = useNow();
  const run = useAction();
  const [filter, setFilter] = useState("all");
  const [taskId, setTaskId] = useState(tasks[0]?.id ?? "");
  const [body, setBody] = useState("");
  const [external, setExternal] = useState(true);

  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const feed = useMemo(
    () =>
      comments
        .filter((c) => taskById.has(c.taskId) && (filter === "all" || (filter === "client" ? !c.internal : c.internal)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [comments, taskById, filter],
  );

  const send = (e) => {
    e.preventDefault();
    if (run(() => addComment(user.id, taskId, body, !external), external ? "Client message logged" : "Internal note added").ok) setBody("");
  };

  return (
    <div className="layout-grid">
      <div className="span-8">
        <Panel
          title="Conversation log"
          subtitle="Comments across this client's deliverables"
          actions={
            <Tabs
              variant="segmented"
              ariaLabel="Message filter"
              value={filter}
              onChange={setFilter}
              items={[
                { key: "all", label: "All" },
                { key: "client", label: "Client-facing" },
                { key: "internal", label: "Internal" },
              ]}
            />
          }
        >
          {feed.length === 0 ? (
            <EmptyState compact icon={MessageSquare} title="No messages yet" />
          ) : (
            <ul className="client-messages">
              {feed.map((c) => {
                const author = employee.get(c.authorId);
                const task = taskById.get(c.taskId);
                return (
                  <li key={c.id} className="client-messages__item">
                    <Avatar id={c.authorId} name={author?.name ?? "?"} size="sm" />
                    <div className="client-messages__body">
                      <div className="client-messages__meta">
                        <strong>{author?.name}</strong>
                        {c.internal ? (
                          <Badge tone="neutral" icon={Lock}>
                            Internal
                          </Badge>
                        ) : (
                          <Badge tone="info">Client-facing</Badge>
                        )}
                        <span className="subtle">{formatRelative(c.createdAt, now)}</span>
                      </div>
                      <p>{c.body}</p>
                      <button type="button" className="client-messages__task" onClick={() => drawer.open(c.taskId)}>
                        <span className="mono">{task.code}</span> {task.title}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
      <div className="span-4">
        <Panel title="Log a message">
          {tasks.length === 0 ? (
            <p className="subtle">Create a task first; messages are attached to deliverables.</p>
          ) : (
            <form className="stack" onSubmit={send}>
              <Field label="Deliverable" required>
                {(id) => (
                  <Select id={id} value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} · {t.title}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Message" required>
                {(id) => <Textarea id={id} rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Client feedback, call notes, decisions…" />}
              </Field>
              <label className="client-messages__toggle">
                <input type="checkbox" checked={external} onChange={(e) => setExternal(e.target.checked)} />
                Client-facing (visible in client communications)
              </label>
              <Button type="submit" variant="primary" icon={Send} disabled={!body.trim()}>
                Log message
              </Button>
            </form>
          )}
        </Panel>
      </div>
    </div>
  );
}
