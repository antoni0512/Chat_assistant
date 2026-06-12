import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { CheckCircle2, AlertCircle, XCircle, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { format, formatDistanceToNow } from "date-fns";

const statusMap = {
  success: { cls: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20", icon: CheckCircle2 },
  warning: { cls: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20", icon: AlertCircle },
  failed: { cls: "text-destructive bg-destructive/10 border-destructive/20", icon: XCircle },
};

export default function History() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    api.get("/executions?limit=100").then((r) => setItems(r.data.items || [])).catch(() => {});
  }, []);

  const filtered = items.filter(
    (e) =>
      e.filename.toLowerCase().includes(q.toLowerCase()) ||
      (e.triggered_by || "").toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6" data-testid="history-page">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" strokeWidth={1.8} />
          <Input
            data-testid="history-search-input"
            placeholder="Search by file or user…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9 font-mono text-sm"
          />
        </div>
        <span className="text-[11px] text-muted-foreground font-mono">{filtered.length} runs</span>
      </div>

      {/* Timeline */}
      <div className="relative pl-7" data-testid="history-timeline">
        <div className="absolute left-2.5 top-2 bottom-2 w-px bg-border" />
        <ul className="space-y-4">
          {filtered.map((e) => {
            const meta = statusMap[e.status] || statusMap.success;
            const Icon = meta.icon;
            return (
              <li key={e.id} className="relative">
                <span className={`absolute -left-7 top-3.5 w-5 h-5 rounded-full border flex items-center justify-center ${meta.cls}`}>
                  <Icon className="w-3 h-3" strokeWidth={2} />
                </span>
                <article className="border border-border rounded-md bg-card p-4 hover:border-primary/40 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-medium truncate">{e.filename}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-medium ${meta.cls} border`}>
                          {e.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-1 font-mono">
                        id {e.id.slice(0, 8)} · by {e.triggered_by} · {e.duration_seconds}s
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="text-[11px] text-muted-foreground font-mono">
                        {format(new Date(e.created_at), "MMM d, HH:mm")}
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        {formatDistanceToNow(new Date(e.created_at), { addSuffix: true })}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-border grid grid-cols-3 gap-3">
                    <Stat label="New Rules" value={e.new_rules} />
                    <Stat label="Synonyms" value={e.new_synonyms} />
                    <Stat label="Files" value={e.modified_files?.length || 0} />
                  </div>
                </article>
              </li>
            );
          })}
          {!filtered.length && (
            <li className="py-16 text-center text-muted-foreground text-sm">No executions match</li>
          )}
        </ul>
      </div>
    </div>
  );
}

const Stat = ({ label, value }) => (
  <div>
    <div className="text-overline">{label}</div>
    <div className="font-mono text-sm font-semibold mt-0.5">{value}</div>
  </div>
);
