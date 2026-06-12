import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "@/components/layout/Sidebar";
import { ContextPanel } from "@/components/layout/ContextPanel";

const TITLES = {
  "/dashboard": { title: "Dashboard", subtitle: "Operational overview of automation, rules, and KB health." },
  "/automation": { title: "Automation", subtitle: "Upload an Excel menu and run KB rule generation." },
  "/assistant": { title: "Assistant", subtitle: "Ask CLIC AI about KB content, SKUs, synonyms, and git changes." },
  "/reports": { title: "Reports", subtitle: "Download and review automation reports." },
  "/history": { title: "Execution History", subtitle: "Complete timeline of automation runs." },
  "/settings": { title: "Settings", subtitle: "Workspace and account preferences." },
};

export const AppLayout = () => {
  const { pathname } = useLocation();
  const meta = TITLES[pathname] || { title: "CLIC AI", subtitle: "" };
  const hideContext = pathname === "/assistant" || pathname === "/settings";
  const hideHeader = pathname === "/assistant";

  return (
    <div className="h-screen w-full flex overflow-hidden bg-background text-foreground">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {!hideHeader && (
          <header className="border-b border-border bg-background px-8 py-5 flex-shrink-0">
            <h1 className="font-display text-2xl font-medium tracking-tight" data-testid="page-title">
              {meta.title}
            </h1>
            {meta.subtitle && (
              <p className="text-sm text-muted-foreground mt-1">{meta.subtitle}</p>
            )}
          </header>
        )}
        <div className="flex-1 overflow-hidden">
          {hideHeader ? (
            <Outlet />
          ) : (
            <div className="h-full overflow-y-auto scrollbar-thin">
              <Outlet />
            </div>
          )}
        </div>
      </main>
      {!hideContext && <ContextPanel />}
    </div>
  );
};
