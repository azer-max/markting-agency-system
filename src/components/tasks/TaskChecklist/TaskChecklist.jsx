import { useState } from "react";
import { Plus } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { addChecklistItem, toggleChecklistItem } from "@/services/task.service";
import { Button } from "@/components/ui/Button/Button";
import { Input } from "@/components/ui/Field/Field";
import { ProgressBar } from "@/components/ui/Progress/Progress";
import "./TaskChecklist.css";

export function TaskChecklist({ task, editable }) {
  const user = useRequiredUser();
  const run = useAction();
  const [newItem, setNewItem] = useState("");
  const done = task.checklist.filter((i) => i.done).length;

  const addItem = (e) => {
    e.preventDefault();
    if (run(() => addChecklistItem(user.id, task.id, newItem)).ok) setNewItem("");
  };

  return (
    <div className="task-checklist">
      <div className="task-checklist__head">
        <h3 className="task-checklist__heading">Checklist</h3>
        {task.checklist.length > 0 && (
          <span className="subtle">
            {done}/{task.checklist.length}
          </span>
        )}
      </div>
      {task.checklist.length > 0 && <ProgressBar value={done / task.checklist.length} tone="success" size="sm" />}
      {task.checklist.length === 0 && !editable && <p className="subtle">No checklist items.</p>}
      <ul className="task-checklist__items">
        {task.checklist.map((item) => (
          <li key={item.id}>
            <label>
              <input type="checkbox" checked={item.done} disabled={!editable} onChange={() => run(() => toggleChecklistItem(user.id, task.id, item.id))} />
              <span className={item.done ? "is-done" : undefined}>{item.label}</span>
            </label>
          </li>
        ))}
      </ul>
      {editable && (
        <form className="task-checklist__add" onSubmit={addItem}>
          <Input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add checklist item" aria-label="New checklist item" />
          <Button type="submit" size="sm" variant="secondary" icon={Plus} disabled={!newItem.trim()}>
            Add
          </Button>
        </form>
      )}
    </div>
  );
}
