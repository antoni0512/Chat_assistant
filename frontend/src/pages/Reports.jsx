import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { FileText, Download, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow, format } from "date-fns";

export default function Reports() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    api.get("/reports?limit=50").then((r) => setItems(r.data.items || [])).catch(() => {});
  }, []);

  const filtered = items.filter(
    (r) =>
      r.title.toLowerCase().includes(q.toLowerCase()) ||
      r.summary.toLowerCase().includes(q.toLowerCase())
  );

  const download = (r) => {
    const blob = new Blob([JSON.stringify(r, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${r.title.replace(/\s+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6" data-testid="reports-page">
      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" strokeWidth={1.8} />
          <Input
            data-testid="reports-search-input"
            placeholder="Search reports…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9 font-mono text-sm"
          />
        </div>
        <span className="text-[11px] text-muted-foreground font-mono">{filtered.length} reports</span>
      </div>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((r) => (
          <article
            key={r.id}
            className="border border-border rounded-md bg-card p-5 hover:border-primary/40 transition-colors"
            data-testid="report-card"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
                <FileText className="w-4 h-4 text-primary" strokeWidth={1.6} />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-sm leading-snug">{r.title}</h3>
                <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{r.summary}</p>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-border flex items-center justify-between">
              <div className="text-[11px] text-muted-foreground">
                <span className="font-mono">{format(new Date(r.created_at), "MMM d, HH:mm")}</span>
                <span className="mx-1.5">·</span>
                <span>{formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => download(r)}
                className="h-7 gap-1.5 text-xs"
                data-testid="report-download-button"
              >
                <Download className="w-3 h-3" strokeWidth={2} /> Download
              </Button>
            </div>
          </article>
        ))}
        {!filtered.length && (
          <div className="col-span-full py-16 text-center text-muted-foreground text-sm">
            No reports found
          </div>
        )}
      </div>
    </div>
  );
}
