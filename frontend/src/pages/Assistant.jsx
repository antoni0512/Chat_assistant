import { useEffect, useRef, useState, useMemo } from "react";
import { api } from "@/lib/api";
import {
  Send,
  Bot,
  Plus,
  Search,
  PenSquare,
  MessageSquare,
  Sparkles,
  Square,
  Trash2,
  PanelLeftClose,
  PanelLeftOpen,
  FileSearch,
  GitBranch,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const STORAGE_KEY = "clic_chats_v1";

const PINNED_PROMPTS = [
  { id: "today", label: "What changed today?", icon: Sparkles, prompt: "What changed today?" },
  { id: "sku", label: "Is SKU P40850-B21 already present?", icon: FileSearch, prompt: "Is SKU P40850-B21 already present?" },
  { id: "files", label: "Show modified files", icon: GitBranch, prompt: "Show modified files" },
  { id: "git", label: "Show git changes today", icon: GitBranch, prompt: "Show git changes today" },
];

const SUGGESTION_CHIPS_UNUSED = []; // kept for backward-compat — pinned chips now render above the input

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const loadChats = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const saveChats = (chats) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
};

// ─── Markdown-ish renderer ─────────────────────────────
const renderText = (text) => {
  const lines = text.split("\n");
  const out = [];
  let inBlock = false;
  let block = [];
  lines.forEach((line, i) => {
    if (line.startsWith("```")) {
      if (inBlock) {
        out.push(
          <pre key={`p-${i}`} className="font-mono text-xs bg-muted/60 border border-border rounded-md p-3 my-2 overflow-x-auto">
            {block.join("\n")}
          </pre>
        );
        block = [];
        inBlock = false;
      } else {
        inBlock = true;
      }
      return;
    }
    if (inBlock) {
      block.push(line);
      return;
    }
    const parts = [];
    let rest = line;
    let key = 0;
    while (rest.length > 0) {
      const bold = rest.match(/\*\*(.+?)\*\*/);
      const code = rest.match(/`([^`]+)`/);
      const first = [bold, code].filter(Boolean).sort((a, b) => a.index - b.index)[0];
      if (!first) {
        parts.push(<span key={key++}>{rest}</span>);
        break;
      }
      if (first.index > 0) parts.push(<span key={key++}>{rest.slice(0, first.index)}</span>);
      if (first === bold) {
        parts.push(<strong key={key++} className="font-semibold">{first[1]}</strong>);
      } else {
        parts.push(
          <code key={key++} className="font-mono text-[12px] px-1 py-0.5 rounded bg-muted border border-border">
            {first[1]}
          </code>
        );
      }
      rest = rest.slice(first.index + first[0].length);
    }
    out.push(
      <div key={`l-${i}`} className="leading-relaxed">
        {parts.length ? parts : <span>&nbsp;</span>}
      </div>
    );
  });
  return out;
};

export default function Assistant() {
  const { user } = useAuth();
  const [chats, setChats] = useState(() => loadChats());
  const [activeId, setActiveId] = useState(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [historyOpen, setHistoryOpen] = useState(true);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  const activeChat = useMemo(() => chats.find((c) => c.id === activeId) || null, [chats, activeId]);
  const messages = activeChat?.messages || [];
  const isEmpty = !activeChat || messages.length === 0;

  useEffect(() => {
    saveChats(chats);
  }, [chats]);

  useEffect(() => {
    if (!isEmpty) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages, sending, isEmpty]);

  const newChat = () => {
    setActiveId(null);
    setInput("");
  };

  const fillPrompt = (text) => {
    setInput(text);
    setTimeout(() => {
      const el = document.querySelector('[data-testid="chat-input"]');
      el?.focus();
      // place cursor at end
      const len = text.length;
      el?.setSelectionRange(len, len);
    }, 0);
  };

  const deleteChat = (id, e) => {
    e?.stopPropagation();
    setChats((c) => c.filter((x) => x.id !== id));
    if (activeId === id) setActiveId(null);
  };

  const abortRef = useRef(null);

  const stopGeneration = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setSending(false);
  };

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || sending) return;

    let chatId = activeId;
    let history = [];

    if (!chatId) {
      // create new chat
      chatId = uid();
      const newC = {
        id: chatId,
        title: msg.length > 48 ? msg.slice(0, 48) + "…" : msg,
        messages: [],
        updated_at: new Date().toISOString(),
      };
      setChats((c) => [newC, ...c]);
      setActiveId(chatId);
    } else {
      history = chats.find((c) => c.id === chatId)?.messages || [];
    }

    const userMsg = { role: "user", content: msg, ts: new Date().toISOString() };
    setChats((c) =>
      c.map((x) =>
        x.id === chatId
          ? { ...x, messages: [...x.messages, userMsg], updated_at: new Date().toISOString() }
          : x
      )
    );
    setInput("");
    setSending(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { data } = await api.post(
        "/assistant/chat",
        { message: msg, history },
        { signal: controller.signal }
      );
      const aiMsg = { role: "assistant", content: data.reply, ts: data.ts };
      setChats((c) =>
        c.map((x) =>
          x.id === chatId
            ? { ...x, messages: [...x.messages, aiMsg], updated_at: new Date().toISOString() }
            : x
        )
      );
    } catch (e) {
      const wasAborted =
        e?.code === "ERR_CANCELED" ||
        e?.name === "CanceledError" ||
        e?.message === "canceled";
      const aiMsg = {
        role: "assistant",
        content: wasAborted
          ? "_Generation stopped by user._"
          : "Sorry — I couldn't reach the assistant. Try again.",
        ts: new Date().toISOString(),
      };
      setChats((c) =>
        c.map((x) =>
          x.id === chatId ? { ...x, messages: [...x.messages, aiMsg] } : x
        )
      );
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  const filteredChats = chats.filter((c) =>
    c.title.toLowerCase().includes(searchQ.toLowerCase())
  );

  return (
    <div className="h-full flex bg-background" data-testid="assistant-page">
      {/* History Sidebar */}
      {historyOpen && (
        <aside className="w-64 border-r border-border bg-card flex flex-col flex-shrink-0" data-testid="chat-history-sidebar">
          <div className="p-3 space-y-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] uppercase tracking-[0.15em] font-semibold text-muted-foreground px-1">
                Chat history
              </span>
              <button
                onClick={() => setHistoryOpen(false)}
                data-testid="close-chat-history"
                title="Close chat history"
                className="p-1 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              >
                <PanelLeftClose className="w-4 h-4" strokeWidth={1.6} />
              </button>
            </div>
            <button
              onClick={newChat}
              data-testid="new-chat-button"
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md hover:bg-secondary text-sm transition-colors group"
            >
              <PenSquare className="w-4 h-4 text-muted-foreground group-hover:text-foreground" strokeWidth={1.6} />
              <span className="font-medium">New chat</span>
            </button>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.8} />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search chats"
                data-testid="chat-search-input"
                className="w-full bg-transparent text-sm pl-9 pr-3 py-2 rounded-md hover:bg-secondary focus:bg-secondary focus:outline-none placeholder:text-muted-foreground transition-colors"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-thin px-3 pb-3">
            <Section label="Chats">
              {filteredChats.length === 0 && (
                <div className="text-[11px] text-muted-foreground/70 px-2 py-2 italic">
                  {searchQ ? "No matches" : "No chats yet"}
                </div>
              )}
              {filteredChats.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setActiveId(c.id)}
                  data-testid={`chat-item-${c.id}`}
                  className={`group flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors ${
                    activeId === c.id
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 flex-shrink-0 opacity-60" strokeWidth={1.6} />
                  <span className="text-xs truncate flex-1">{c.title}</span>
                  <button
                    onClick={(e) => deleteChat(c.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:text-destructive transition-opacity"
                    data-testid={`delete-chat-${c.id}`}
                  >
                    <Trash2 className="w-3 h-3" strokeWidth={1.8} />
                  </button>
                </div>
              ))}
            </Section>
          </div>

          {/* User footer */}
          <div className="p-3 border-t border-border">
            <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-md">
              <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center text-[11px] font-semibold text-primary">
                {(user?.name || user?.email || "?").slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium truncate">{user?.name || "User"}</div>
                <div className="text-[10px] text-muted-foreground font-mono">CLIC AI · Developer</div>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Top bar */}
        <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-6 py-4 bg-background/80 backdrop-blur-sm border-b border-transparent">
          <div className="flex items-center gap-2">
            {!historyOpen && (
              <button
                onClick={() => setHistoryOpen(true)}
                data-testid="open-chat-history"
                title="Open chat history"
                className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors mr-1"
              >
                <PanelLeftOpen className="w-4 h-4" strokeWidth={1.6} />
              </button>
            )}
            <div className="w-7 h-7 rounded-md bg-primary/10 border border-primary/30 flex items-center justify-center">
              <Bot className="w-3.5 h-3.5 text-primary" strokeWidth={1.8} />
            </div>
            <div>
              <div className="font-display text-sm font-semibold">CLIC AI Assistant</div>
              <div className="text-[10px] text-muted-foreground font-mono">clic-mock-local · ready for Ollama</div>
            </div>
          </div>
          {activeChat && (
            <button
              onClick={newChat}
              data-testid="close-active-chat"
              title="New chat"
              className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            >
              <PenSquare className="w-4 h-4" strokeWidth={1.6} />
            </button>
          )}
        </div>

        {isEmpty ? (
          <EmptyState
            onPick={fillPrompt}
            input={input}
            setInput={setInput}
            onSend={() => send()}
            onStop={stopGeneration}
            sending={sending}
            userName={user?.name || user?.email?.split("@")[0]}
          />
        ) : (
          <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin pt-20">
            <div className="max-w-3xl mx-auto px-6 py-6 space-y-6">
              {messages.map((m, i) => (
                <Message key={i} role={m.role} content={m.content} />
              ))}
              {sending && (
                <div className="flex gap-3 items-start animate-fade-in-up" data-testid="thinking-indicator">
                  <Avatar />
                  <div className="flex items-center gap-2.5 px-1 py-2 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">Thinking</span>
                    <span className="flex items-center gap-1">
                      <span className="w-1 h-1 rounded-full bg-foreground animate-pulse" />
                      <span className="w-1 h-1 rounded-full bg-foreground animate-pulse" style={{ animationDelay: "0.15s" }} />
                      <span className="w-1 h-1 rounded-full bg-foreground animate-pulse" style={{ animationDelay: "0.3s" }} />
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Input bar (always at bottom when in conversation) */}
        {!isEmpty && (
          <div className="border-t border-border bg-background">
            <div className="max-w-3xl mx-auto px-6 py-4 space-y-3">
              <PinnedChips onSelect={fillPrompt} disabled={sending} />
              <ChatInputBar
                value={input}
                onChange={setInput}
                onSend={() => send()}
                onStop={stopGeneration}
                disabled={sending}
              />
              <div className="text-[10px] text-muted-foreground text-center mt-2 font-mono">
                CLIC AI can make mistakes. Verify KB changes before merging.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Pinned chips row (above input) ───────────────────
const PinnedChips = ({ onSelect, disabled }) => (
  <div className="flex flex-wrap items-center justify-center gap-2" data-testid="pinned-chips">
    {PINNED_PROMPTS.map((p) => {
      const Icon = p.icon;
      return (
        <button
          key={p.id}
          onClick={() => onSelect(p.prompt)}
          disabled={disabled}
          data-testid={`pinned-${p.id}`}
          className="flex items-center gap-1.5 border border-border rounded-full px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/30 disabled:opacity-50 transition-colors"
        >
          <Icon className="w-3.5 h-3.5 text-primary/70" strokeWidth={1.8} />
          {p.label}
        </button>
      );
    })}
  </div>
);

// ─── Empty state ────────────────────────────────────────
const EmptyState = ({ onPick, input, setInput, onSend, onStop, sending, userName }) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 pt-16">
      <div className="w-full max-w-2xl space-y-7">
        <div className="text-center space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight">
            How can I help{userName ? `, ${userName}` : ""}?
          </h1>
          <p className="text-sm text-muted-foreground">
            Ask about KB content, SKU existence, synonyms, automation reports, execution history, or git changes.
          </p>
        </div>

        <PinnedChips onSelect={onPick} disabled={sending} />

        <ChatInputBar
          value={input}
          onChange={setInput}
          onSend={onSend}
          onStop={onStop}
          disabled={sending}
          large
        />
      </div>
    </div>
  );
};

// ─── Input pill ─────────────────────────────────────────
const ChatInputBar = ({ value, onChange, onSend, onStop, disabled, large }) => {
  const inputRef = useRef(null);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && value.trim()) onSend();
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!disabled && value.trim()) onSend();
      }}
      className={`relative flex items-end gap-2 border border-border bg-card rounded-3xl ${
        large ? "px-3 py-2.5 shadow-sm" : "px-3 py-2"
      } focus-within:border-foreground/40 transition-colors`}
      data-testid="chat-input-form"
    >
      <button
        type="button"
        className="flex-shrink-0 w-8 h-8 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
        title="Attach"
      >
        <Plus className="w-4 h-4" strokeWidth={2} />
      </button>

      <textarea
        ref={inputRef}
        data-testid="chat-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask anything"
        rows={1}
        disabled={disabled}
        className="flex-1 bg-transparent resize-none py-1.5 text-sm focus:outline-none placeholder:text-muted-foreground font-sans disabled:opacity-60"
        style={{ minHeight: "28px", maxHeight: "140px" }}
      />

      <div className="flex items-center gap-1 flex-shrink-0">
        {disabled ? (
          <button
            type="button"
            onClick={onStop}
            data-testid="chat-stop-button"
            title="Stop generation"
            className="w-9 h-9 rounded-full bg-foreground text-background hover:bg-foreground/85 flex items-center justify-center transition-colors group"
          >
            <Square className="w-3.5 h-3.5 fill-current group-hover:scale-110 transition-transform" strokeWidth={0} />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!value.trim()}
            data-testid="chat-send-button"
            className="w-9 h-9 rounded-full bg-foreground text-background hover:bg-foreground/85 disabled:bg-muted disabled:text-muted-foreground flex items-center justify-center transition-colors"
          >
            <Send className="w-4 h-4" strokeWidth={2} />
          </button>
        )}
      </div>
    </form>
  );
};

// ─── Message bubbles ───────────────────────────────────
const Avatar = () => (
  <div className="w-8 h-8 rounded-md bg-primary/10 border border-primary/30 flex-shrink-0 flex items-center justify-center">
    <Bot className="w-4 h-4 text-primary" strokeWidth={1.8} />
  </div>
);

const Message = ({ role, content }) => {
  if (role === "user") {
    return (
      <div className="flex gap-3 items-start justify-end animate-fade-in-up" data-testid="chat-message-user">
        <div className="bg-secondary text-secondary-foreground rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm max-w-[80%]">
          {content}
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-3 items-start animate-fade-in-up" data-testid="chat-message-assistant">
      <Avatar />
      <div className="text-sm max-w-[85%] space-y-1.5 pt-1">
        {renderText(content)}
      </div>
    </div>
  );
};

// ─── Section ──────────────────────────────────────────
const Section = ({ label, children }) => (
  <div className="mt-4 first:mt-3">
    <div className="text-[10px] uppercase tracking-[0.15em] font-semibold text-muted-foreground/70 px-2 mb-1.5">
      {label}
    </div>
    <div className="space-y-0.5">{children}</div>
  </div>
);
