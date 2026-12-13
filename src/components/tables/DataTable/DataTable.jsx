import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { cx } from "@/utils/classNames";
import { Button } from "@/components/ui/Button/Button";
import { EmptyState } from "@/components/ui/States/States";
import "./DataTable.css";

/** Desktop table that becomes a card list on mobile. */
export function DataTable({ rows, columns, getRowId, onRowClick, rowTone, emptyTitle = "Nothing here yet", emptyDescription, initialSort, dense, caption, pageSize = 50 }) {
  const isMobile = useIsMobile();
  const [sort, setSort] = useState(initialSort ?? null);
  const [limit, setLimit] = useState(pageSize);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = col.sortValue(a);
      const vb = col.sortValue(b);
      return (va > vb ? 1 : va < vb ? -1 : 0) * dir;
    });
  }, [rows, columns, sort]);

  if (!rows.length) return <EmptyState title={emptyTitle} description={emptyDescription} compact />;

  const visible = sorted.slice(0, limit);
  const more =
    sorted.length > limit ? (
      <div className="dt-more">
        <span className="subtle">
          Showing {limit} of {sorted.length}
        </span>
        <Button size="sm" variant="ghost" onClick={() => setLimit((l) => l + pageSize)}>
          Show {Math.min(pageSize, sorted.length - limit)} more
        </Button>
      </div>
    ) : null;

  if (isMobile) {
    const primary = columns.find((c) => c.primary) ?? columns[0];
    const rest = columns.filter((c) => c !== primary && !c.hideOnMobile);
    return (
      <>
        <ul className="dt-cards">
          {visible.map((row) => {
            const tone = rowTone?.(row);
            const content = (
              <>
                <div className="dt-card__title">{primary.render(row)}</div>
                <dl className="dt-card__fields">
                  {rest.map((col) => (
                    <div key={col.key} className="dt-card__field">
                      <dt>{col.header}</dt>
                      <dd>{col.render(row)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            );
            return (
              <li key={getRowId(row)} className={cx("dt-card", tone && `dt-row--${tone}`)}>
                {onRowClick ? (
                  <button type="button" className="dt-card__button" onClick={() => onRowClick(row)}>
                    {content}
                  </button>
                ) : (
                  content
                )}
              </li>
            );
          })}
        </ul>
        {more}
      </>
    );
  }

  const toggleSort = (key) => setSort((s) => (s?.key === key ? (s.dir === "asc" ? { key, dir: "desc" } : null) : { key, dir: "asc" }));

  return (
    <div className="dt-wrap">
      <table className={cx("dt", dense && "dt--dense")}>
        {caption && <caption className="visually-hidden">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                style={{ width: col.width, textAlign: col.align }}
                aria-sort={sort?.key === col.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
              >
                {col.sortValue ? (
                  <button type="button" className="dt__sort" onClick={() => toggleSort(col.key)}>
                    {col.header}
                    {sort?.key === col.key && (sort.dir === "asc" ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                  </button>
                ) : (
                  col.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => {
            const tone = rowTone?.(row);
            return (
              <tr
                key={getRowId(row)}
                className={cx(onRowClick && "dt-row--clickable", tone && `dt-row--${tone}`)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={onRowClick ? (e) => e.key === "Enter" && onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
              >
                {columns.map((col) => (
                  <td key={col.key} style={{ textAlign: col.align }}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {more}
    </div>
  );
}
