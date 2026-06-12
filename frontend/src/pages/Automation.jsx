import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import {
  Upload,
  Play,
  Download,
  FileSpreadsheet,
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  GitBranch,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

const STEPS = [
  { id: "parse", label: "Parsing Excel menu" },
  { id: "match", label: "Matching against existing KB" },
  { id: "generate", label: "Generating new rules & synonyms" },
  { id: "commit", label: "Writing files & generating report" },
];

export default function Automation() {
  const [file, setFile] = useState(null);
  const [uploadId, setUploadId] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState(-1);
  const [result, setResult] = useState(null);
  const inputRef = useRef(null);

  const handleFile = (f) => {
    if (!f) return;
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) {
      toast.error("Please upload an Excel (.xlsx, .xls) or CSV file");
      return;
    }
    setFile(f);
    setUploadId(null);
    setResult(null);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const uploadFile = async () => {
    if (!file) return null;
    const form = new FormData();
    form.append("file", file);
    const { data } = await api.post("/automation/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    setUploadId(data.upload_id);
    return data;
  };

  const runAutomation = async () => {
    if (!file) {
      toast.error("Select an Excel menu first");
      return;
    }
    setRunning(true);
    setResult(null);
    setProgress(0);
    setCurrentStep(0);

    try {
      const up = await uploadFile();

      // Animate stepper while waiting for backend
      const interval = setInterval(() => {
        setProgress((p) => Math.min(p + 7, 95));
        setCurrentStep((s) => Math.min(s + (Math.random() > 0.5 ? 1 : 0), STEPS.length - 1));
      }, 400);

      const { data } = await api.post("/automation/run", { file_name: up?.filename });

      clearInterval(interval);
      setProgress(100);
      setCurrentStep(STEPS.length);
      setResult(data);
      toast.success(`Automation complete — ${data.new_rules} new rules`);
    } catch (e) {
      toast.error("Automation failed");
    } finally {
      setRunning(false);
    }
  };

  const downloadReport = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clic_report_${result.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6" data-testid="automation-page">
      {/* Upload card */}
      <section className="border border-border rounded-md bg-card">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-display font-medium">Upload Excel Menu</h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Drag & drop a menu file or click to browse. Supported: .xlsx, .xls, .csv
            </p>
          </div>
          <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-mono">
            <GitBranch className="w-3 h-3 inline mr-1" strokeWidth={2} />
            main
          </span>
        </div>

        <div className="p-5">
          {!file ? (
            <div
              data-testid="upload-dropzone"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              className={`border-2 border-dashed rounded-lg p-12 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                isDragging
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50 hover:bg-muted/40"
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-secondary border border-border flex items-center justify-center mb-4">
                <Upload className="w-5 h-5 text-muted-foreground" strokeWidth={1.6} />
              </div>
              <div className="text-sm font-medium">Drop your menu file here</div>
              <div className="text-xs text-muted-foreground mt-1">
                or <span className="text-primary">browse</span> · max 50MB
              </div>
              <input
                ref={inputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => handleFile(e.target.files?.[0])}
                className="hidden"
                data-testid="upload-file-input"
              />
            </div>
          ) : (
            <div className="border border-border rounded-md p-4 flex items-center gap-4" data-testid="selected-file">
              <div className="w-10 h-10 rounded-md bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.6} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-mono text-sm truncate">{file.name}</div>
                <div className="text-[11px] text-muted-foreground">
                  {(file.size / 1024).toFixed(1)} KB {uploadId && "· uploaded"}
                </div>
              </div>
              <button
                onClick={() => {
                  setFile(null);
                  setUploadId(null);
                  setResult(null);
                  setProgress(0);
                  setCurrentStep(-1);
                }}
                className="p-1.5 hover:bg-secondary rounded-md text-muted-foreground hover:text-foreground transition-colors"
                data-testid="clear-file-button"
              >
                <X className="w-4 h-4" strokeWidth={1.8} />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between mt-5">
            <div className="text-[11px] text-muted-foreground font-mono">
              Engine: <span className="text-foreground">clic-automation v2.6.0</span>
            </div>
            <Button
              data-testid="run-automation-button"
              onClick={runAutomation}
              disabled={!file || running}
              className="gap-2"
            >
              {running ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Running…
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" strokeWidth={2} /> Run Automation
                </>
              )}
            </Button>
          </div>
        </div>
      </section>

      {/* Progress */}
      {(running || progress > 0) && (
        <section className="border border-border rounded-md bg-card animate-fade-in-up">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h3 className="font-display font-medium">Execution Progress</h3>
            <span className="font-mono text-xs text-muted-foreground">{progress}%</span>
          </div>
          <div className="p-5 space-y-5">
            <Progress value={progress} className="h-1.5" data-testid="execution-progress" />
            <ol className="space-y-3">
              {STEPS.map((step, i) => {
                const done = i < currentStep || (!running && progress === 100);
                const active = i === currentStep && running;
                return (
                  <li key={step.id} className="flex items-center gap-3 text-sm">
                    <span className="flex-shrink-0 w-5 h-5 flex items-center justify-center">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" strokeWidth={2} />
                      ) : active ? (
                        <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                      ) : (
                        <span className="w-2 h-2 rounded-full border border-muted-foreground/40" />
                      )}
                    </span>
                    <span className={done ? "text-foreground" : active ? "text-foreground" : "text-muted-foreground"}>
                      {step.label}
                    </span>
                    {active && <Loader2 className="w-3 h-3 animate-spin text-primary" />}
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}

      {/* Summary cards */}
      {result && (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in-up">
            <SummaryCard label="New Rules" value={result.new_rules} icon={Sparkles} accent="primary" />
            <SummaryCard label="Existing Rules" value={result.existing_rules} icon={CheckCircle2} accent="muted" />
            <SummaryCard label="New Synonyms" value={result.new_synonyms} icon={Sparkles} accent="amber" />
            <SummaryCard label="Modified Files" value={result.modified_files?.length || 0} icon={FileSpreadsheet} accent="emerald" />
          </section>

          <section className="border border-border rounded-md bg-card animate-fade-in-up">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="font-display font-medium">Run Output</h3>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-mono">
                  id: {result.id} · duration: {result.duration_seconds}s
                </p>
              </div>
              <Button variant="outline" onClick={downloadReport} className="gap-2" data-testid="download-report-button">
                <Download className="w-4 h-4" strokeWidth={2} /> Download Report
              </Button>
            </div>
            <div className="p-5">
              <div className="text-overline mb-2">Modified KB Files</div>
              <ul className="space-y-1">
                {result.modified_files?.map((f) => (
                  <li key={f} className="font-mono text-xs text-muted-foreground flex items-center gap-2">
                    <GitBranch className="w-3 h-3" strokeWidth={2} />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}

      {/* Recent uploads */}
      <RecentUploads />
    </div>
  );
}

const SummaryCard = ({ label, value, icon: Icon, accent }) => {
  const accents = {
    primary: "bg-primary/10 text-primary border-primary/20",
    emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    muted: "bg-secondary text-foreground border-border",
  };
  return (
    <div className="border border-border rounded-md bg-card p-4">
      <div className="flex items-center justify-between">
        <div className="text-overline">{label}</div>
        <div className={`w-7 h-7 rounded-md border flex items-center justify-center ${accents[accent]}`}>
          <Icon className="w-3.5 h-3.5" strokeWidth={1.8} />
        </div>
      </div>
      <div className="font-display text-3xl font-medium mt-3">{value}</div>
    </div>
  );
};

const RecentUploads = () => {
  const [items, setItems] = useState([]);
  useEffect(() => {
    api.get("/automation/uploads").then((r) => setItems(r.data.items || [])).catch(() => {});
  }, []);
  if (!items.length) return null;
  return (
    <section className="border border-border rounded-md bg-card">
      <div className="px-5 py-4 border-b border-border">
        <h3 className="font-display font-medium text-sm">Recent Uploads</h3>
      </div>
      <ul className="divide-y divide-border">
        {items.slice(0, 5).map((u) => (
          <li key={u.id} className="px-5 py-3 flex items-center gap-3">
            <FileSpreadsheet className="w-4 h-4 text-muted-foreground" strokeWidth={1.6} />
            <div className="min-w-0 flex-1">
              <div className="font-mono text-xs truncate">{u.filename}</div>
              <div className="text-[10px] text-muted-foreground">
                {u.size_kb} KB · {formatDistanceToNow(new Date(u.uploaded_at), { addSuffix: true })}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
