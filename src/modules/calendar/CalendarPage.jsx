import { useSearchParams } from "react-router-dom";
import { CalendarDays, Users } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { ContentCalendar } from "./components/ContentCalendar/ContentCalendar";
import { TeamCalendar } from "./components/TeamCalendar/TeamCalendar";

/** Content calendar (publishing schedule) and employee calendars (tasks, meetings, leave, holidays). */
export default function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const mode = params.get("mode") === "team" ? "team" : "content";
  const setMode = (m) => {
    const next = new URLSearchParams(params);
    next.set("mode", m);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <PageHeader
        title="Calendar"
        description={mode === "content" ? "Publishing schedule across clients, campaigns and platforms" : "Tasks, meetings, leave, holidays and deep work"}
        actions={
          <Tabs
            variant="segmented"
            ariaLabel="Calendar type"
            value={mode}
            onChange={setMode}
            items={[
              { key: "content", label: "Content calendar", icon: CalendarDays },
              { key: "team", label: "Employee calendar", icon: Users },
            ]}
          />
        }
      />
      {mode === "content" ? <ContentCalendar /> : <TeamCalendar />}
    </div>
  );
}
