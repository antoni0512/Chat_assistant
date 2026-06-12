import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeProvider";
import { Sun, Moon, Monitor, User, Shield, KeyRound, Bell } from "lucide-react";

export default function Settings() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-6" data-testid="settings-page">
      {/* Account */}
      <Section title="Account" icon={User}>
        <Row label="Name" value={user?.name || "—"} />
        <Row label="Email" value={user?.email || "—"} mono />
        <Row label="Role" value={user?.role || "—"} />
      </Section>

      {/* Appearance */}
      <Section title="Appearance" icon={Monitor}>
        <div className="space-y-2">
          <div className="text-xs text-muted-foreground">Theme</div>
          <div className="grid grid-cols-2 gap-2 max-w-sm">
            <ThemeButton active={theme === "light"} onClick={() => setTheme("light")} icon={Sun} label="Light" testId="theme-light" />
            <ThemeButton active={theme === "dark"} onClick={() => setTheme("dark")} icon={Moon} label="Dark" testId="theme-dark" />
          </div>
        </div>
      </Section>

      {/* Security */}
      <Section title="Security" icon={Shield}>
        <Row label="Session" value="Bearer token in localStorage" mono />
        <Row label="Token expiry" value="24 hours" />
        <div className="pt-2">
          <button className="text-xs text-primary hover:underline flex items-center gap-1.5">
            <KeyRound className="w-3 h-3" strokeWidth={2} /> Change password
          </button>
        </div>
      </Section>

      {/* Notifications */}
      <Section title="Notifications" icon={Bell}>
        <Row label="Automation completion" value="In-app toast" />
        <Row label="Failed runs" value="In-app toast" />
      </Section>

      <div className="text-[11px] text-muted-foreground font-mono pt-4">
        CLIC AI · v2.6.0 · build a3f8c1
      </div>
    </div>
  );
}

const Section = ({ title, icon: Icon, children }) => (
  <section className="border border-border rounded-md bg-card">
    <div className="px-5 py-4 border-b border-border flex items-center gap-2">
      <Icon className="w-4 h-4 text-muted-foreground" strokeWidth={1.6} />
      <h2 className="font-display font-medium text-sm">{title}</h2>
    </div>
    <div className="p-5 space-y-3 text-sm">{children}</div>
  </section>
);

const Row = ({ label, value, mono }) => (
  <div className="flex items-center justify-between gap-4 py-1">
    <span className="text-muted-foreground text-xs">{label}</span>
    <span className={mono ? "font-mono text-xs" : "text-sm"}>{value}</span>
  </div>
);

const ThemeButton = ({ active, onClick, icon: Icon, label, testId }) => (
  <button
    onClick={onClick}
    data-testid={testId}
    className={`flex items-center gap-2 px-3 py-2 rounded-md border text-sm transition-colors ${
      active
        ? "border-primary bg-primary/5 text-foreground"
        : "border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
    }`}
  >
    <Icon className="w-4 h-4" strokeWidth={1.8} />
    {label}
  </button>
);
