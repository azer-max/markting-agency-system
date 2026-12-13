import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Briefcase,
  Building2,
  CalendarPlus,
  CheckCheck,
  CornerDownLeft,
  FileText,
  FolderOpen,
  ListChecks,
  ListPlus,
  Megaphone,
  Play,
  Receipt,
  Search,
  Send,
  UserRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { NAVIGATION } from "@/config/navigation";
import { PERMISSIONS as P } from "@/config/permissions";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useVisibleTasks } from "@/hooks/useInsights";
import { globalModals } from "@/lib/ui/globalModals";
import { isTaskOpen } from "@/services/engines";
import { startTimer, submitForReview } from "@/services/task.service";
import { cx } from "@/utils/classNames";
import { useEscape } from "@/components/ui/Modal/Modal";
import "./CommandPalette.css";

const matches = (item, query) => {
  if (!query) return true;
  const haystack = `${item.label} ${item.hint ?? ""} ${item.keywords ?? ""}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((token) => haystack.includes(token));
};

/** ⌘K command center: global search + actions, scoped by permissions. */
export function CommandPalette({ onClose }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const navigate = useNavigate();
  const run = useAction();
  const { user, can, canAny } = usePermissions();
  const clients = useCollection("clients");
  const projects = useCollection("projects");
  const campaigns = useCollection("campaigns");
  const employees = useCollection("employees");
  const invoices = useCollection("invoices");
  const files = useCollection("files");
  const tasks = useVisibleTasks();
  useEscape(true, onClose);

  useEffect(() => inputRef.current?.focus(), []);

  const items = useMemo(() => {
    if (!user) return [];
    const go = (path) => () => {
      onClose();
      navigate(path);
    };
    const open = (modal) => () => globalModals.open(modal);
    const myOpen = tasks.filter((t) => t.assigneeId === user.id && isTaskOpen(t));

    const commands = [
      { id: "c-task", group: "Commands", label: "Create task", icon: ListPlus, run: open({ kind: "createTask" }), allowed: can(P.TASKS_CREATE) },
      { id: "c-client", group: "Commands", label: "Create client", icon: Building2, run: open({ kind: "createClient" }), allowed: can(P.CLIENTS_MANAGE) },
      { id: "c-project", group: "Commands", label: "Create project", icon: Briefcase, run: open({ kind: "createProject" }), allowed: can(P.PROJECTS_MANAGE) },
      { id: "c-campaign", group: "Commands", label: "Create campaign", icon: Megaphone, run: open({ kind: "createCampaign" }), allowed: can(P.CAMPAIGNS_MANAGE) },
      { id: "c-invoice", group: "Commands", label: "Create invoice", icon: Receipt, run: open({ kind: "createInvoice" }), allowed: can(P.INVOICES_MANAGE) },
      { id: "c-quote", group: "Commands", label: "Create quote", icon: FileText, run: open({ kind: "createQuote" }), allowed: can(P.QUOTES_MANAGE) },
      { id: "c-meeting", group: "Commands", label: "Schedule meeting", icon: CalendarPlus, run: open({ kind: "scheduleMeeting" }), allowed: can(P.MEETINGS_SCHEDULE) },
      {
        id: "c-assign",
        group: "Commands",
        label: "Assign task",
        hint: "Open unassigned & team tasks",
        icon: UserRound,
        run: go("/tasks?view=board"),
        allowed: can(P.TASKS_ASSIGN),
      },
      { id: "c-approvals", group: "Commands", label: "Review approvals", icon: CheckCheck, run: go("/approvals"), allowed: can(P.APPROVALS_REVIEW) },
    ];

    const timerItems = myOpen.slice(0, 8).map((t) => ({
      id: `timer-${t.id}`,
      group: "Start timer",
      label: `Start timer: ${t.title}`,
      hint: t.code,
      icon: Play,
      keywords: "timer track time start",
      run: () => {
        run(() => startTimer(user.id, t.id), "Timer started");
        onClose();
      },
    }));

    const reviewItems = myOpen
      .filter((t) => t.status === "IN_PROGRESS" || t.status === "REVISION")
      .slice(0, 6)
      .map((t) => ({
        id: `review-${t.id}`,
        group: "Request approval",
        label: `Request approval: ${t.title}`,
        hint: t.code,
        icon: Send,
        keywords: "submit review approval",
        run: () => {
          run(() => submitForReview(user.id, t.id), "Submitted for review");
          onClose();
        },
      }));

    const pages = NAVIGATION.flatMap((g) =>
      g.items
        .filter((i) => canAny(i.anyOf))
        .map((i) => ({ id: `nav-${i.path}`, group: "Go to", label: g.label ? `${g.label} › ${i.label}` : i.label, icon: i.icon, run: go(i.path) })),
    );

    const search = [
      ...(can(P.CLIENTS_VIEW) ? clients.map((c) => ({ id: c.id, group: "Clients", label: c.companyName, hint: c.industry, icon: Building2, run: go(`/clients/${c.id}`) })) : []),
      ...(can(P.PROJECTS_VIEW) ? projects.map((p) => ({ id: p.id, group: "Projects", label: p.name, hint: p.code, icon: Briefcase, run: go(`/projects/${p.id}`) })) : []),
      ...(can(P.CAMPAIGNS_VIEW) ? campaigns.map((c) => ({ id: c.id, group: "Campaigns", label: c.name, hint: c.kpi, icon: Megaphone, run: go(`/campaigns/${c.id}`) })) : []),
      ...tasks.map((t) => ({ id: t.id, group: "Tasks", label: t.title, hint: t.code, icon: ListChecks, keywords: t.code, run: go(`${window.location.pathname}?task=${t.id}`) })),
      ...(can(P.TEAM_VIEW) ? employees.map((e) => ({ id: e.id, group: "Employees", label: e.name, hint: e.title, icon: UserRound, run: go(`/team/${e.id}`) })) : []),
      ...(can(P.INVOICES_VIEW)
        ? invoices.map((i) => ({
            id: i.id,
            group: "Invoices",
            label: i.number,
            hint: clients.find((c) => c.id === i.clientId)?.companyName,
            icon: Receipt,
            run: go(`/invoices/${i.id}`),
          }))
        : []),
      ...(can(P.FILES_VIEW) ? files.map((f) => ({ id: f.id, group: "Files", label: f.name, hint: f.kind.toUpperCase(), icon: FolderOpen, run: go(`/files?file=${f.id}`) })) : []),
    ];

    return [...commands.filter((c) => c.allowed), ...timerItems, ...reviewItems, ...pages, ...search];
  }, [user, tasks, clients, projects, campaigns, employees, invoices, files, can, canAny, navigate, onClose, run]);

  const results = useMemo(() => {
    const filtered = items.filter((i) => matches(i, query));
    if (query) return filtered.slice(0, 40);
    return filtered.filter((i) => i.group === "Commands" || i.group === "Start timer").slice(0, 14);
  }, [items, query]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      results[active].run();
    }
  };

  let lastGroup = "";
  return createPortal(
    <div className="palette-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="palette__search">
          <Search size={16} aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search clients, projects, tasks, people, invoices, files… or type a command"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={results[active] ? `palette-item-${active}` : undefined}
          />
          <kbd>esc</kbd>
        </div>
        <div className="palette__results" id="palette-results" role="listbox" ref={listRef}>
          {results.length === 0 && <p className="palette__empty">No results for “{query}”.</p>}
          {results.map((item, index) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const Icon = item.icon;
            return (
              <div key={item.id}>
                {header && <p className="palette__group">{header}</p>}
                <button
                  type="button"
                  id={`palette-item-${index}`}
                  role="option"
                  aria-selected={index === active}
                  data-index={index}
                  className={cx("palette__item", index === active && "is-active")}
                  onMouseMove={() => setActive(index)}
                  onClick={item.run}
                >
                  <Icon size={15} aria-hidden />
                  <span className="palette__label truncate">{item.label}</span>
                  {item.hint && <span className="palette__hint truncate">{item.hint}</span>}
                  {index === active && <CornerDownLeft size={13} className="palette__enter" aria-hidden />}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
