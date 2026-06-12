import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Activity, FileText, CheckCircle2, TrendingUp, AlertCircle } from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  LineChart,
  Line,
} from "recharts";
import { formatDistanceToNow, format } from "date-fns";

const StatusDot = ({ status }) => {
  const map = {
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    failed: "bg-destructive",
  };
  return <span className={`inline-block w-1.5 h-1.5 rounded-full ${map[status] || "bg-muted-foreground"}`} />;
};

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [executions, setExecutions] = useState([]);
  const [reports, setReports] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get("/dashboard/stats").then((r) => setStats(r.data)),
      api.get("/executions?limit=8").then((r) => setExecutions(r.data.items)),
      api.get("/reports?limit=6").then((r) => setReports(r.data.items)),
    ]).catch(() => {});
  }, []);

  const k = stats?.kpis || {};

  return (
    <div className="p-8 space-y-8 max-w-[1600px] mx-auto" data-testid="dashboard-page">
      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Total Rules" value={k.total_rules} icon={CheckCircle2} trend="+8.2%" />
        <Kpi label="Today's Changes" value={k.today_changes} icon={Activity} trend="live" trendIsLive />
        <Kpi label="Success Rate" value={`${k.success_rate ?? "—"}%`} icon={TrendingUp} trend="+1.4%" />
        <Kpi label="Total Executions" value={k.total_executions} icon={FileText} trend="" />
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard title="Daily Automation Executions" subtitle="Last 14 days" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={stats?.daily_executions || []}>
              <defs>
                <linearGradient id="execFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                stroke="hsl(var(--muted-foreground))"
                fontSize={10}
                tickFormatter={(d) => format(new Date(d), "MMM d")}
                tickLine={false}
                axisLine={false}
              />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 6,
                  fontSize: 12,
                }}
              />
              <Area type="monotone" dataKey="executions" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#execFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Rules Created" subtitle="Cumulative growth">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={stats?.rules_over_time || []}>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                stroke="hsl(var(--muted-foreground))"
                fontSize={10}
                tickFormatter={(d) => format(new Date(d), "d/M")}
                tickLine={false}
                axisLine={false}
              />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 6,
                  fontSize: 12,
                }}
              />
              <Line type="monotone" dataKey="rules" stroke="hsl(var(--chart-2))" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard title="Most Modified KB Files" subtitle="Last 30 days" className="lg:col-span-1">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stats?.most_modified_files || []} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis
                type="category"
                dataKey="file"
                stroke="hsl(var(--muted-foreground))"
                fontSize={9}
                tickLine={false}
                axisLine={false}
                width={140}
                tickFormatter={(v) => v.split("/").pop()}
              />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 6,
                  fontSize: 11,
                }}
              />
              <Bar dataKey="count" fill="hsl(var(--chart-3))" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Recent Executions */}
        <div className="lg:col-span-2 border border-border rounded-md bg-card">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="font-display font-medium">Recent Executions</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">Latest 8 automation runs</p>
            </div>
          </div>
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm" data-testid="recent-executions-table">
              <thead>
                <tr className="text-overline text-left border-b border-border">
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 px-3 font-medium">File</th>
                  <th className="py-2 px-3 font-medium text-right">Rules</th>
                  <th className="py-2 px-3 font-medium text-right">Syn</th>
                  <th className="py-2 px-3 font-medium">When</th>
                </tr>
              </thead>
              <tbody>
                {executions.map((e) => (
                  <tr key={e.id} className="border-b border-border last:border-0 hover:bg-secondary/40 transition-colors">
                    <td className="py-2 px-3">
                      <span className="inline-flex items-center gap-1.5">
                        <StatusDot status={e.status} />
                        <span className="text-xs capitalize">{e.status}</span>
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-xs truncate max-w-[200px]">{e.filename}</td>
                    <td className="py-2 px-3 font-mono text-xs text-right">{e.new_rules}</td>
                    <td className="py-2 px-3 font-mono text-xs text-right">{e.new_synonyms}</td>
                    <td className="py-2 px-3 text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(e.created_at), { addSuffix: true })}
                    </td>
                  </tr>
                ))}
                {executions.length === 0 && (
                  <tr><td colSpan={5} className="py-8 text-center text-muted-foreground text-sm">No executions</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Recent Reports */}
      <section className="border border-border rounded-md bg-card">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="font-display font-medium">Recent Reports</h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">Generated by automation runs</p>
        </div>
        <ul className="divide-y divide-border" data-testid="recent-reports-list">
          {reports.map((r) => (
            <li key={r.id} className="px-5 py-3 hover:bg-secondary/40 transition-colors flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{r.title}</div>
                <div className="text-xs text-muted-foreground mt-0.5 truncate">{r.summary}</div>
              </div>
              <div className="text-[11px] text-muted-foreground whitespace-nowrap">
                {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
              </div>
            </li>
          ))}
          {reports.length === 0 && <li className="px-5 py-6 text-sm text-muted-foreground">No reports yet</li>}
        </ul>
      </section>
    </div>
  );
}

const Kpi = ({ label, value, icon: Icon, trend, trendIsLive }) => (
  <div className="border border-border rounded-md bg-card p-5" data-testid={`kpi-${label.toLowerCase().replace(/\s+/g, "-")}`}>
    <div className="flex items-center justify-between">
      <div className="text-overline">{label}</div>
      <Icon className="w-4 h-4 text-muted-foreground" strokeWidth={1.6} />
    </div>
    <div className="font-display text-3xl font-medium mt-3">{value ?? "—"}</div>
    {trend && (
      <div className={`text-[11px] mt-2 font-mono flex items-center gap-1 ${trendIsLive ? "text-primary" : "text-emerald-600 dark:text-emerald-400"}`}>
        {trendIsLive && <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />}
        {trend}
      </div>
    )}
  </div>
);

const ChartCard = ({ title, subtitle, children, className = "" }) => (
  <div className={`border border-border rounded-md bg-card ${className}`}>
    <div className="px-5 py-4 border-b border-border">
      <h3 className="font-display font-medium text-sm">{title}</h3>
      <p className="text-[11px] text-muted-foreground mt-0.5">{subtitle}</p>
    </div>
    <div className="p-3">{children}</div>
  </div>
);
