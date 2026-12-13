import {
  Briefcase,
  Building2,
  CalendarPlus,
  CalendarOff,
  FileText,
  ListPlus,
  LogOut,
  Megaphone,
  Menu as MenuIcon,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  UserRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PERMISSIONS as P } from "@/config/permissions";
import { usePermissions } from "@/hooks/useCurrentUser";
import { store } from "@/lib/db/store";
import { toast } from "@/lib/realtime/eventBus";
import { session } from "@/lib/session";
import { globalModals } from "@/lib/ui/globalModals";
import { NotificationCenter } from "@/components/notifications/NotificationCenter/NotificationCenter";
import { ActiveTimer } from "@/components/tasks/ActiveTimer/ActiveTimer";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Button, IconButton } from "@/components/ui/Button/Button";
import { Menu } from "@/components/ui/Menu/Menu";
import "./TopHeader.css";

export function TopHeader({ onOpenNav }) {
  const { user, role, can } = usePermissions();
  const navigate = useNavigate();
  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform);

  const createItems = [
    { key: "task", label: "Task", icon: ListPlus, onSelect: () => globalModals.open({ kind: "createTask" }), disabled: !can(P.TASKS_CREATE) },
    { key: "meeting", label: "Meeting", icon: CalendarPlus, onSelect: () => globalModals.open({ kind: "scheduleMeeting" }), disabled: !can(P.MEETINGS_SCHEDULE) },
    { key: "client", label: "Client", icon: Building2, onSelect: () => globalModals.open({ kind: "createClient" }), disabled: !can(P.CLIENTS_MANAGE) },
    { key: "project", label: "Project", icon: Briefcase, onSelect: () => globalModals.open({ kind: "createProject" }), disabled: !can(P.PROJECTS_MANAGE) },
    { key: "campaign", label: "Campaign", icon: Megaphone, onSelect: () => globalModals.open({ kind: "createCampaign" }), disabled: !can(P.CAMPAIGNS_MANAGE) },
    { key: "quote", label: "Quote", icon: FileText, onSelect: () => globalModals.open({ kind: "createQuote" }), disabled: !can(P.QUOTES_MANAGE) },
    { key: "invoice", label: "Invoice", icon: Receipt, onSelect: () => globalModals.open({ kind: "createInvoice" }), disabled: !can(P.INVOICES_MANAGE) },
    { key: "leave", label: "Leave request", icon: CalendarOff, onSelect: () => globalModals.open({ kind: "requestLeave" }), disabled: !can(P.LEAVE_REQUEST) },
  ].filter((i) => !i.disabled);

  const userItems = [
    { key: "profile", label: "My profile", icon: UserRound, onSelect: () => user && navigate(`/team/${user.id}`) },
    {
      key: "reset",
      label: "Reset demo data",
      icon: RotateCcw,
      onSelect: () => {
        store.reset();
        toast("Demo data was reset to a fresh, live dataset.", "info");
      },
    },
    { key: "switch", label: "Switch user", icon: LogOut, onSelect: () => session.signOut() },
  ];

  return (
    <header className="top-header">
      <IconButton icon={MenuIcon} label="Open navigation" className="top-header__menu" onClick={onOpenNav} />
      <button type="button" className="top-header__search" onClick={() => globalModals.open({ kind: "commandPalette" })}>
        <Search size={14} aria-hidden />
        <span className="top-header__search-text">Search or run a command…</span>
        <kbd>{isMac ? "⌘" : "Ctrl"} K</kbd>
      </button>
      <div className="top-header__actions">
        <ActiveTimer />
        {createItems.length > 0 && (
          <Menu
            align="end"
            label="Create"
            items={createItems}
            trigger={(props) => (
              <Button variant="primary" size="sm" icon={Plus} {...props}>
                <span className="top-header__create-label">Create</span>
              </Button>
            )}
          />
        )}
        <NotificationCenter />
        {user && (
          <Menu
            align="end"
            label="Account"
            items={userItems}
            trigger={(props) => (
              <button type="button" className="top-header__user" {...props}>
                <Avatar id={user.id} name={user.name} size="sm" />
                <span className="top-header__user-text">
                  <span className="truncate">{user.name.split(" ")[0]}</span>
                  <span className="top-header__role truncate">{role?.label}</span>
                </span>
              </button>
            )}
          />
        )}
      </div>
    </header>
  );
}
