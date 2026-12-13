import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useIsCompact } from "@/hooks/useMediaQuery";
import { globalModals } from "@/lib/ui/globalModals";
import { startWorkers } from "@/services/workers/scheduler";
import { GlobalModalHost } from "@/components/modals/GlobalModalHost/GlobalModalHost";
import { Sidebar } from "@/components/navigation/Sidebar/Sidebar";
import { TopHeader } from "@/components/navigation/TopHeader/TopHeader";
import { TaskDrawer } from "@/components/tasks/TaskDrawer/TaskDrawer";
import { Drawer } from "@/components/ui/Drawer/Drawer";
import { ErrorBoundary } from "@/components/ui/States/States";
import { Toaster } from "@/components/ui/Toaster/Toaster";
import "./AppLayout.css";

/** Authenticated shell: sidebar, header, workers, global drawer/modals and toasts. */
export function AppLayout() {
  const user = useCurrentUser();
  const location = useLocation();
  const isMobile = useIsCompact();
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => startWorkers(), []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        globalModals.get()?.kind === "commandPalette" ? globalModals.close() : globalModals.open({ kind: "commandPalette" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setNavOpen(false), [location.pathname]);

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  return (
    <div className="app-layout">
      <a href="#main-content" className="app-layout__skip">
        Skip to content
      </a>
      {!isMobile && (
        <div className="app-layout__sidebar">
          <Sidebar />
        </div>
      )}
      {isMobile && (
        <Drawer open={navOpen} onClose={() => setNavOpen(false)} label="Navigation" side="left" width="md">
          <Sidebar onNavigate={() => setNavOpen(false)} />
        </Drawer>
      )}
      <div className="app-layout__main">
        <TopHeader onOpenNav={() => setNavOpen(true)} />
        <main id="main-content" className="app-layout__content" tabIndex={-1}>
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
      <TaskDrawer />
      <GlobalModalHost />
      <Toaster />
    </div>
  );
}
