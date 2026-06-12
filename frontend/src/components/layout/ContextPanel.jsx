import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatDistanceToNow } from "date-fns";
import { FileSpreadsheet, FileText, GitCommit, Activity, Database, AlertCircle, CheckCircle2 } from "lucide-react";

const StatusBadge = ({ status }) => {
  const map = {
    success: { cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", icon: CheckCircle2 },
    warning: { cls: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20", icon: AlertCircle },
    failed: { cls: "bg-destructive/10 text-destructive border-destructive/20", icon: AlertCircle },
  };
  const meta = map[status] || map.success;
  const Icon = meta.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider border ${meta.cls}`}>
      <Icon className="w-3 h-3" strokeWidth={2} />
      {status}
    </span>
  );
};

export const ContextPanel = () => {
  const [ctx, setCtx] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await api.get("/context");
        if (active) setCtx(data);
      } catch (e) {
        /* ignore */
      }
    };
    load();
    const id = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  return (
    <aside
      data-testid="context-panel"
      className="hidden lg:flex w-80 border-l border-border flex-shrink-0 flex-col bg-card overflow-y-auto scrollbar-thin"
    >
      <div className="px-5 py-4 border-b border-border">
        <div className="text-overline">Context</div>
        <div className="font-display font-medium text-sm mt-1">Live workspace state</div>
      </div>

      <div className="flex-1 px-5 py-4 space-y-6">
        {/* Latest execution */}
        <section>
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.8} />
            <h3 className="text-overline">Latest Execution</h3>
          </div>
          {ctx?.latest_execution ? (
            <div className="space-y-2" data-testid="context-latest-execution">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono truncate">{ctx.latest_execution.filename}</span>
                <StatusBadge status={ctx.latest_execution.status} />
              </div>
              <div className="text-[11px] text-muted-foreground">
                {formatDistanceToNow(new Date(ctx.latest_execution.created_at), { addSuffix: true })}
                {" · "}{ctx.latest_execution.duration_seconds}s
              </div>
              <div className="flex gap-3 text-[11px] text-muted-foreground pt-1">
                <span><span className="text-foreground font-semibold">{ctx.latest_execution.new_rules}</span> rules</span>
                <span><span className="text-foreground font-semibold">{ctx.latest_execution.new_synonyms}</span> syn</span>
                <span><span className="text-foreground font-semibold">{ctx.latest_execution.modified_files?.length || 0}</span> files</span>
              </div>
            </div>
          ) : (
            <Empty label="No executions yet" />
          )}
        </section>

        {/* Latest upload */}
        <section>
          <div className="flex items-center gap-2 mb-2">
            <FileSpreadsheet className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.8} />
            <h3 className="text-overline">Uploaded Menu</h3>
          </div>
          {ctx?.latest_upload ? (
            <div className="flex items-center justify-between gap-2 py-2 px-3 border border-border rounded-md">
              <div className="min-w-0">
                <div className="text-xs font-mono truncate">{ctx.latest_upload.filename}</div>
                <div className="text-[10px] text-muted-foreground">{ctx.latest_upload.size_kb} KB</div>
              </div>
            </div>
          ) : (
            <Empty label="No file uploaded" />
          )}
        </section>

        {/* Recent reports */}
        <section>
          <div className="flex items-center gap-2 mb-2">
            <FileText className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.8} />
            <h3 className="text-overline">Recent Reports</h3>
          </div>
          {ctx?.recent_reports?.length ? (
            <ul className="space-y-2">
              {ctx.recent_reports.slice(0, 4).map((r) => (
                <li key={r.id} className="text-xs">
                  <div className="truncate font-medium">{r.title}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty label="No reports yet" />
          )}
        </section>

        {/* Modified files */}
        <section>
          <div className="flex items-center gap-2 mb-2">
            <GitCommit className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.8} />
            <h3 className="text-overline">Recently Modified</h3>
          </div>
          {ctx?.modified_files?.length ? (
            <ul className="space-y-1.5">
              {ctx.modified_files.slice(0, 6).map((f) => (
                <li key={f.file} className="text-[11px] font-mono text-muted-foreground truncate">
                  {f.file}
                </li>
              ))}
            </ul>
          ) : (
            <Empty label="No file changes" />
          )}
        </section>

        {/* Quick stats */}
        <section>
          <div className="flex items-center gap-2 mb-2">
            <Database className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.8} />
            <h3 className="text-overline">Quick Stats</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="KB Rules" value={ctx?.quick_stats?.total_rules ?? "—"} />
            <Stat label="Executions" value={ctx?.quick_stats?.total_executions ?? "—"} />
          </div>
        </section>
      </div>
    </aside>
  );
};

const Empty = ({ label }) => (
  <div className="text-[11px] text-muted-foreground italic">{label}</div>
);

const Stat = ({ label, value }) => (
  <div className="border border-border rounded-md px-3 py-2">
    <div className="text-overline">{label}</div>
    <div className="font-mono text-lg font-semibold mt-0.5">{value}</div>
  </div>
);
