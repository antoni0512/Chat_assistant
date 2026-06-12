import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Workflow,
  Bot,
  FileText,
  History,
  Settings as SettingsIcon,
  LogOut,
  Sun,
  Moon,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeProvider";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, testId: "sidebar-nav-dashboard" },
  { to: "/automation", label: "Automation", icon: Workflow, testId: "sidebar-nav-automation" },
  { to: "/assistant", label: "Assistant", icon: Bot, testId: "sidebar-nav-assistant" },
  { to: "/reports", label: "Reports", icon: FileText, testId: "sidebar-nav-reports" },
  { to: "/history", label: "Execution History", icon: History, testId: "sidebar-nav-history" },
  { to: "/settings", label: "Settings", icon: SettingsIcon, testId: "sidebar-nav-settings" },
];

export const Sidebar = ({ collapsed, onToggle }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  if (collapsed) {
    return (
      <aside
        data-testid="app-sidebar-collapsed"
        className="w-14 border-r border-border flex-shrink-0 flex flex-col items-center bg-card py-3 gap-1"
      >
        <button
          onClick={onToggle}
          data-testid="sidebar-open"
          title="Open sidebar"
          className="w-9 h-9 rounded-md hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
        >
          <PanelLeftOpen className="w-4 h-4" strokeWidth={1.6} />
        </button>
        <div className="w-8 h-8 rounded-md bg-primary/10 border border-primary/30 flex items-center justify-center mt-1 mb-3">
          <Sparkles className="w-4 h-4 text-primary" strokeWidth={1.8} />
        </div>
        <nav className="flex flex-col gap-1 flex-1">
          {NAV.map(({ to, label, icon: Icon, testId }) => (
            <NavLink
              key={to}
              to={to}
              data-testid={`${testId}-collapsed`}
              title={label}
              className={({ isActive }) =>
                `w-9 h-9 rounded-md flex items-center justify-center transition-colors ${
                  isActive
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`
              }
            >
              <Icon className="w-4 h-4" strokeWidth={1.6} />
            </NavLink>
          ))}
        </nav>
        <button
          onClick={toggleTheme}
          title="Toggle theme"
          className="w-9 h-9 rounded-md hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
        >
          {theme === "dark" ? <Sun className="w-4 h-4" strokeWidth={1.8} /> : <Moon className="w-4 h-4" strokeWidth={1.8} />}
        </button>
        <button
          onClick={handleLogout}
          title="Logout"
          className="w-9 h-9 rounded-md hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
        >
          <LogOut className="w-4 h-4" strokeWidth={1.8} />
        </button>
      </aside>
    );
  }

  return (
    <aside
      data-testid="app-sidebar"
      className="w-64 border-r border-border flex-shrink-0 flex flex-col bg-card"
    >
      {/* Brand */}
      <div className="px-5 py-5 border-b border-border flex items-center gap-3">
        <div className="w-8 h-8 rounded-md bg-primary/10 border border-primary/30 flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-primary" strokeWidth={1.8} />
        </div>
        <div className="leading-tight flex-1 min-w-0">
          <div className="font-display font-semibold text-base tracking-tight">CLIC AI</div>
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Engineering Platform
          </div>
        </div>
        <button
          onClick={onToggle}
          data-testid="sidebar-close"
          title="Close sidebar"
          className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
        >
          <PanelLeftClose className="w-4 h-4" strokeWidth={1.6} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 scrollbar-thin overflow-y-auto">
        <div className="text-overline px-3 mb-2">Workspace</div>
        {NAV.map(({ to, label, icon: Icon, testId }) => (
          <NavLink
            key={to}
            to={to}
            data-testid={testId}
            className={({ isActive }) =>
              `group flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                isActive
                  ? "bg-secondary text-foreground font-medium"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`w-4 h-4 ${isActive ? "text-primary" : ""}`}
                  strokeWidth={1.6}
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User */}
      <div className="px-3 py-3 border-t border-border space-y-2">
        <div className="flex items-center gap-2 px-2 py-2 rounded-md">
          <div className="w-8 h-8 rounded-full bg-secondary border border-border flex items-center justify-center text-xs font-semibold">
            {(user?.name || user?.email || "?").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate" data-testid="sidebar-user-name">
              {user?.name || "User"}
            </div>
            <div className="text-[11px] text-muted-foreground font-mono truncate">
              {user?.email}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            data-testid="sidebar-theme-toggle"
            onClick={toggleTheme}
            className="flex-1 flex items-center justify-center gap-2 text-xs px-3 py-2 rounded-md border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            {theme === "dark" ? (
              <>
                <Sun className="w-3.5 h-3.5" strokeWidth={1.8} />
                Light
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" strokeWidth={1.8} />
                Dark
              </>
            )}
          </button>
          <button
            data-testid="sidebar-logout"
            onClick={handleLogout}
            className="flex items-center justify-center px-3 py-2 rounded-md border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            title="Logout"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </aside>
  );
};
