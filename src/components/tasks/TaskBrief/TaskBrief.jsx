import { useLookups } from "@/hooks/useData";
import "./TaskBrief.css";

/** Brief, references and the client's brand rules for a task. */
export function TaskBrief({ task, showBrand = true }) {
  const { client } = useLookups();
  const brand = client.get(task.clientId)?.brand;

  return (
    <div className="task-brief">
      <section className="task-brief__section">
        <h3 className="task-brief__heading">Brief</h3>
        <p className="task-brief__text">{task.description || <span className="subtle">No brief provided.</span>}</p>
      </section>
      {task.references.length > 0 && (
        <section className="task-brief__section">
          <h3 className="task-brief__heading">References</h3>
          <ul className="task-brief__list">
            {task.references.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      )}
      {showBrand && brand && (
        <section className="task-brief__section">
          <h3 className="task-brief__heading">Brand rules</h3>
          <div className="task-brief__brand">
            <div className="task-brief__swatches" aria-label="Client brand colors">
              {brand.colors.map((c) => (
                <span key={c} className="task-brief__swatch" style={{ background: c }} title={c} />
              ))}
            </div>
            <span className="muted">{brand.fonts.join(", ")}</span>
            <span className="subtle">· {brand.toneOfVoice}</span>
          </div>
          <ul className="task-brief__list">
            {brand.guidelines.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
