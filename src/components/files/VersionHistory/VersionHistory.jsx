import { useLookups } from "@/hooks/useData";
import { formatDateTime } from "@/utils/date";
import { formatFileSize } from "@/utils/format";
import { cx } from "@/utils/classNames";
import "./VersionHistory.css";

/** Every upload is kept: v1 → v2 → v3 → final. */
export function VersionHistory({ file, selectedId, onSelect }) {
  const { employee } = useLookups();
  const versions = [...file.versions].reverse();
  return (
    <ol className="versions" aria-label={`Version history of ${file.name}`}>
      {versions.map((v, i) => (
        <li key={v.id}>
          <button type="button" className={cx("versions__item", selectedId === v.id && "is-selected")} onClick={() => onSelect?.(v.id)} disabled={!onSelect}>
            <span className={cx("versions__label mono", (v.label === "final" || (i === 0 && file.isFinal)) && "versions__label--final")}>{v.label}</span>
            <span className="versions__body">
              <span className="versions__who">
                {employee.get(v.uploadedById)?.name ?? "Unknown"} <span className="subtle">· {formatDateTime(v.uploadedAt)}</span>
              </span>
              {v.note && <span className="versions__note">{v.note}</span>}
            </span>
            <span className="subtle versions__size">{formatFileSize(v.sizeKb)}</span>
            {i === 0 && <span className="versions__latest">Latest</span>}
          </button>
        </li>
      ))}
    </ol>
  );
}
