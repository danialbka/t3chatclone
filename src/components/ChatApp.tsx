"use client";

import { cn } from "@/lib/cn";
import { Markdown } from "@/components/Markdown";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Search,
  Pin,
  Pencil,
  Trash2,
  Sun,
  Moon,
  Monitor,
  PanelLeft,
  SlidersHorizontal,
  Copy,
  Check,
  RotateCcw,
  ArrowUp,
  Square,
  Paperclip,
  Globe,
  ChevronDown,
  X
} from "lucide-react";

type Role = "system" | "user" | "assistant";
type Message = {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
};

type Thread = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  messages: Message[];
};

type AppState = {
  threads: Thread[];
  activeThreadId: string;
  model: string;
};

const STORAGE_KEY = "t3chat.clone.v1";
const THEME_KEY = "t3chat.clone.theme.v1";
const MODELS = [
  { id: "gpt-4o-mini", label: "GPT-4o mini" },
  { id: "gpt-4.1-mini", label: "GPT-4.1 mini" },
  { id: "gpt-4.1", label: "GPT-4.1" },
] as const;

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function makeNewThread(): Thread {
  const now = Date.now();
  return {
    id: newId(),
    title: "New chat",
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: newId(),
        role: "assistant",
        createdAt: now,
        content:
          "Hey! This is a local t3.chat-style clone UI.\n\nSet OPENAI_API_KEY to enable real streaming responses.\n\nTip: open `/t3chat-static` to view the logged-in snapshot we captured.",
      },
    ],
  };
}

function safeLoadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || !Array.isArray(parsed.threads) || typeof parsed.activeThreadId !== "string") {
      return null;
    }
    return {
      ...parsed,
      model: typeof (parsed as any).model === "string" ? (parsed as any).model : MODELS[0].id,
      threads: (parsed as any).threads.map((t: any) => ({
        ...t,
        pinned: Boolean(t?.pinned),
        messages: Array.isArray(t?.messages) ? t.messages : [],
      })),
    };
  } catch {
    return null;
  }
}

export function ChatApp() {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<AppState>(() => {
    const thread = makeNewThread();
    return {
      threads: [thread],
      activeThreadId: thread.id,
      model: MODELS[0].id,
    };
  });

  const [query, setQuery] = useState("");
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [renamingThreadId, setRenamingThreadId] = useState<string | null>(null);
  const [renamingTitle, setRenamingTitle] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"auto" | "dark" | "light">("light");
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const loaded = safeLoadState();
    if (loaded) {
      setState(loaded);
    }
    const storedTheme = localStorage.getItem(THEME_KEY);
    if (storedTheme === "dark" || storedTheme === "light" || storedTheme === "auto") {
      setTheme(storedTheme);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(THEME_KEY, theme);

    const root = document.documentElement;
    const apply = (mode: "auto" | "dark" | "light") => {
      root.classList.remove("theme-dark");
      if (mode === "dark") {
        root.classList.add("theme-dark");
      } else if (mode === "auto") {
        const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)")?.matches;
        if (prefersDark) root.classList.add("theme-dark");
      }
    };

    apply(theme);

    if (theme !== "auto") return;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const onChange = () => apply("auto");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme, hydrated]);

  const cycleTheme = () => {
    setTheme((t) => (t === "light" ? "dark" : t === "dark" ? "auto" : "light"));
  };

  useEffect(() => {
    if (!settingsOpen && !modelMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!(e.target instanceof Node)) return;
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setSettingsOpen(false);
      }
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target)) {
        setModelMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [settingsOpen, modelMenuOpen]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, hydrated]);

  const activeThread = state.threads.find((t) => t.id === state.activeThreadId) ?? state.threads[0];

  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    const threads = [...state.threads].sort((a, b) => {
      const pa = a.pinned ? 1 : 0;
      const pb = b.pinned ? 1 : 0;
      if (pa !== pb) return pb - pa;
      return b.updatedAt - a.updatedAt;
    });
    if (!q) return threads;
    return threads.filter((t) => t.title.toLowerCase().includes(q));
  }, [query, state.threads]);

  const scrollToBottom = (behavior: ScrollBehavior = "instant") => {
    endRef.current?.scrollIntoView({ behavior, block: "end" });
  };

  useEffect(() => {
    scrollToBottom("instant");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeThread?.id]);

  const setActiveThreadId = (id: string) => {
    setState((s) => ({ ...s, activeThreadId: id }));
    setSidebarOpen(false);
  };

  const createNewChat = () => {
    const t = makeNewThread();
    setState((s) => ({ ...s, threads: [t, ...s.threads], activeThreadId: t.id }));
    setInput("");
    scrollToBottom("instant");
    setSidebarOpen(false);
  };

  const deleteThread = (id: string) => {
    setState((s) => {
      const remaining = s.threads.filter((t) => t.id !== id);
      if (!remaining.length) {
        const t = makeNewThread();
        return { ...s, threads: [t], activeThreadId: t.id };
      }
      const activeThreadId = s.activeThreadId === id ? remaining[0]!.id : s.activeThreadId;
      return { ...s, threads: remaining, activeThreadId };
    });
  };

  const togglePinThread = (id: string) => {
    setState((s) => ({
      ...s,
      threads: s.threads.map((t) =>
        t.id === id ? { ...t, pinned: !t.pinned, updatedAt: Date.now() } : t
      ),
    }));
  };

  const beginRenameThread = (t: Thread) => {
    setRenamingThreadId(t.id);
    setRenamingTitle(t.title);
  };

  const commitRenameThread = (id: string, title: string) => {
    const next = title.trim();
    if (!next) return;
    setState((s) => ({
      ...s,
      threads: s.threads.map((t) => (t.id === id ? { ...t, title: next, updatedAt: Date.now() } : t)),
    }));
    setRenamingThreadId(null);
    setRenamingTitle("");
  };

  const cancelRenameThread = () => {
    setRenamingThreadId(null);
    setRenamingTitle("");
  };

  const exportJson = (filename: string, data: unknown) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportActiveThread = () => {
    if (!activeThread) return;
    exportJson(`t3chat-thread-${activeThread.id}.json`, activeThread);
    setSettingsOpen(false);
  };

  const exportAllThreads = () => {
    exportJson("t3chat-threads.json", state);
    setSettingsOpen(false);
  };

  const clearAllThreads = () => {
    if (!window.confirm("Clear all chats? This cannot be undone.")) return;
    const t = makeNewThread();
    setState({ threads: [t], activeThreadId: t.id, model: state.model });
    setSettingsOpen(false);
  };

  const triggerImport = () => {
    importRef.current?.click();
  };

  const importFromFile = async (file: File) => {
    const raw = await file.text();
    const parsed = JSON.parse(raw) as any;

    const normalizeThread = (t: any): Thread => {
      const now = Date.now();
      const id = newId();
      const msgs: Message[] = Array.isArray(t?.messages)
        ? t.messages.map((m: any) => ({
            id: newId(),
            role: m?.role === "assistant" || m?.role === "system" ? m.role : "user",
            content: String(m?.content ?? ""),
            createdAt: typeof m?.createdAt === "number" ? m.createdAt : now,
          }))
        : [];

      return {
        id,
        title: String(t?.title ?? "Imported chat"),
        createdAt: typeof t?.createdAt === "number" ? t.createdAt : now,
        updatedAt: typeof t?.updatedAt === "number" ? t.updatedAt : now,
        pinned: Boolean(t?.pinned),
        messages: msgs,
      };
    };

    if (parsed && Array.isArray(parsed.threads)) {
      const imported = parsed.threads.map(normalizeThread);
      setState((s) => ({
        ...s,
        threads: [...imported, ...s.threads],
        activeThreadId: imported[0]?.id ?? s.activeThreadId,
      }));
    } else {
      const t = normalizeThread(parsed);
      setState((s) => ({ ...s, threads: [t, ...s.threads], activeThreadId: t.id }));
    }

    setSettingsOpen(false);
    setSidebarOpen(false);
  };

  const clearActive = () => {
    if (!activeThread) return;
    setState((s) => ({
      ...s,
      threads: s.threads.map((t) =>
        t.id === activeThread.id
          ? { ...t, messages: [], title: "New chat", updatedAt: Date.now() }
          : t
      ),
    }));
  };

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 900);
    } catch {
      // ignore
    }
  };

  const autoResizeInput = () => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "0px";
    const next = Math.min(el.scrollHeight, 200);
    el.style.height = `${next}px`;
  };

  useEffect(() => {
    autoResizeInput();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  const streamAssistant = async (opts: {
    threadId: string;
    assistantMessageId: string;
    apiMessages: Message[];
    model: string;
  }) => {
    const { threadId, assistantMessageId, apiMessages, model } = opts;

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages: apiMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok || !res.body) {
        const err = await res.text().catch(() => "Request failed.");
        throw new Error(err);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += decoder.decode(value);

        setState((s) => ({
          ...s,
          threads: s.threads.map((t) => {
            if (t.id !== threadId) return t;
            return {
              ...t,
              updatedAt: Date.now(),
              messages: t.messages.map((m) =>
                m.id === assistantMessageId ? { ...m, content: acc } : m
              ),
            };
          }),
        }));
        requestAnimationFrame(() => scrollToBottom("instant"));
      }
    } catch (err: any) {
      const msg = typeof err?.message === "string" ? err.message : "Something went wrong.";
      setState((s) => ({
        ...s,
        threads: s.threads.map((t) => {
          if (t.id !== threadId) return t;
          return {
            ...t,
            updatedAt: Date.now(),
            messages: t.messages.map((m) =>
              m.id === assistantMessageId ? { ...m, content: `Error: ${msg}` } : m
            ),
          };
        }),
      }));
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }
  };

  const send = async () => {
    if (!activeThread) return;
    const text = input.trim();
    if (!text || isStreaming) return;

    setInput("");
    setIsStreaming(true);

    const threadId = activeThread.id;
    const now = Date.now();
    const model = state.model;
    const userMsg: Message = { id: newId(), role: "user", content: text, createdAt: now };
    const assistantMsg: Message = { id: newId(), role: "assistant", content: "", createdAt: now };

    const apiMessages = [...activeThread.messages, userMsg];

    setState((s) => ({
      ...s,
      threads: s.threads.map((t) => {
        if (t.id !== threadId) return t;
        const nextTitle =
          t.title === "New chat" && !t.messages.some((m) => m.role === "user")
            ? text.slice(0, 48)
            : t.title;
        return {
          ...t,
          title: nextTitle,
          updatedAt: now,
          messages: [...t.messages, userMsg, assistantMsg],
        };
      }),
    }));

    scrollToBottom("smooth");
    await streamAssistant({
      threadId,
      assistantMessageId: assistantMsg.id,
      apiMessages,
      model,
    });
  };

  const regenerateFromIndex = async (assistantIndex: number) => {
    if (!activeThread || isStreaming) return;
    const threadId = activeThread.id;
    const model = state.model;
    const now = Date.now();

    const truncated = activeThread.messages.slice(0, assistantIndex).filter(Boolean);
    const assistantMsg: Message = { id: newId(), role: "assistant", content: "", createdAt: now };

    setIsStreaming(true);
    setState((s) => ({
      ...s,
      threads: s.threads.map((t) =>
        t.id === threadId
          ? { ...t, updatedAt: now, messages: [...truncated, assistantMsg] }
          : t
      ),
    }));

    scrollToBottom("smooth");
    await streamAssistant({
      threadId,
      assistantMessageId: assistantMsg.id,
      apiMessages: truncated,
      model,
    });
  };

  const beginEdit = (m: Message) => {
    if (isStreaming) return;
    setEditingMessageId(m.id);
    setEditingText(m.content);
  };

  const cancelEdit = () => {
    setEditingMessageId(null);
    setEditingText("");
  };

  const saveEditAndRegenerate = async (userIndex: number) => {
    if (!activeThread || isStreaming) return;
    const threadId = activeThread.id;
    const model = state.model;
    const now = Date.now();

    const trimmed = editingText.trim();
    if (!trimmed) return;

    const upTo = activeThread.messages.slice(0, userIndex);
    const editedUser: Message = {
      ...activeThread.messages[userIndex]!,
      content: trimmed,
      createdAt: activeThread.messages[userIndex]!.createdAt,
    };
    const assistantMsg: Message = { id: newId(), role: "assistant", content: "", createdAt: now };
    const nextMessages = [...upTo, editedUser];

    cancelEdit();
    setIsStreaming(true);
    setState((s) => ({
      ...s,
      threads: s.threads.map((t) =>
        t.id === threadId
          ? {
              ...t,
              title:
                t.title === "New chat" && !upTo.some((m) => m.role === "user")
                  ? trimmed.slice(0, 48)
                  : t.title,
              updatedAt: now,
              messages: [...nextMessages, assistantMsg],
            }
          : t
      ),
    }));

    scrollToBottom("smooth");
    await streamAssistant({
      threadId,
      assistantMessageId: assistantMsg.id,
      apiMessages: nextMessages,
      model,
    });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void send();
  };

  return (
    <div className="flex h-dvh w-full gap-2 overflow-hidden bg-background/90 p-2 text-foreground md:gap-3 md:p-3">
      {/* Sidebar */}
      <aside className="hidden w-[280px] flex-col rounded-2xl border border-sidebar-border/90 bg-sidebar/95 backdrop-blur md:flex">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <div className="font-semibold text-[17px] tracking-tight text-sidebar-foreground">t3.chat</div>
        </div>

        <div className="px-3 py-3 space-y-3">
          <button
            type="button"
            onClick={createNewChat}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground shadow-sm transition-colors hover:brightness-95"
          >
            <Plus size={16} />
            New Chat
          </button>

          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sidebar-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your threads..."
              className="w-full rounded-xl border border-sidebar-border bg-card/80 py-2 pl-9 pr-3 text-sm text-sidebar-foreground placeholder:text-sidebar-muted focus:outline-none focus:border-ring focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          <div className="space-y-0.5">
            {filteredThreads.map((t) => (
              <div
                key={t.id}
                className={cn(
                  "group relative flex items-center gap-2 rounded-lg px-3 py-2 transition-all",
                  t.id === activeThread?.id
                    ? "border border-sidebar-border bg-card text-sidebar-foreground shadow-sm"
                    : "border border-transparent text-sidebar-muted hover:bg-sidebar-accent/80 hover:text-sidebar-foreground"
                )}
              >
                {renamingThreadId === t.id ? (
                  <input
                    autoFocus
                    value={renamingTitle}
                    onChange={(e) => setRenamingTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitRenameThread(t.id, renamingTitle);
                      if (e.key === "Escape") cancelRenameThread();
                    }}
                    onBlur={() => commitRenameThread(t.id, renamingTitle)}
                    className="w-full rounded-lg border border-sidebar-border bg-card px-2 py-1 text-sm text-sidebar-foreground placeholder:text-sidebar-muted focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(t.id)}
                    className={cn(
                      "flex-1 truncate text-left text-sm font-medium transition-colors",
                      t.id === activeThread?.id
                        ? "text-sidebar-foreground"
                        : "text-sidebar-muted group-hover:text-sidebar-foreground"
                    )}
                    title={t.title}
                  >
                    {t.title || "Untitled"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePinThread(t.id);
                  }}
                  className={cn(
                    "invisible opacity-0 transition-all group-hover:visible group-hover:opacity-100",
                    t.pinned ? "visible opacity-100 text-primary" : "text-sidebar-muted hover:text-sidebar-foreground"
                  )}
                  title={t.pinned ? "Unpin chat" : "Pin chat"}
                >
                  <Pin size={14} className={t.pinned ? "fill-current" : ""} />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    beginRenameThread(t);
                  }}
                  className="invisible opacity-0 transition-all group-hover:visible group-hover:opacity-100 text-sidebar-muted hover:text-sidebar-foreground"
                  title="Rename chat"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteThread(t.id);
                  }}
                  className="invisible opacity-0 transition-all group-hover:visible group-hover:opacity-100 hover:text-destructive"
                  title="Delete chat"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-sidebar-border p-4">
          <div className="flex items-center gap-3 rounded-xl border border-sidebar-border bg-card/70 px-2 py-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-accent text-xs font-medium text-sidebar-accent-foreground">
              T3
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-medium text-sidebar-foreground">t3.chat clone</span>
              <span className="text-xs text-sidebar-muted">Local Storage</span>
            </div>
            <button
              type="button"
              onClick={cycleTheme}
              className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-lg text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"
              aria-label="Toggle theme"
              title={`Theme: ${theme}`}
            >
              {theme === "light" ? (
                <Sun size={18} />
              ) : theme === "dark" ? (
                <Moon size={18} />
              ) : (
                <Monitor size={18} />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex min-w-0 flex-1 flex-col rounded-2xl border border-border/70 bg-card/35 backdrop-blur-sm">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between rounded-t-2xl border-b border-border/60 bg-background/70 px-4 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="mr-1 inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary/50 hover:text-foreground md:hidden"
              aria-label="Open sidebar"
            >
              <PanelLeft size={18} />
            </button>
            <span className="text-sm font-medium text-muted-foreground">{activeThread?.title || "New chat"}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative" ref={settingsRef}>
              <button
                type="button"
                onClick={() => setSettingsOpen((v) => !v)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                aria-label="Settings"
              >
                <SlidersHorizontal size={18} />
              </button>
              {settingsOpen && (
                <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl">
                  <button
                    type="button"
                    onClick={exportActiveThread}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-muted/20"
                  >
                    Export current chat
                  </button>
                  <button
                    type="button"
                    onClick={exportAllThreads}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-muted/20"
                  >
                    Export all chats
                  </button>
                  <button
                    type="button"
                    onClick={triggerImport}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-muted/20"
                  >
                    Import chat JSON…
                  </button>
                  <a
                    href="/t3chat-static"
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-muted/20"
                  >
                    Open snapshot reference
                  </a>
                  <div className="h-px bg-border" />
                  <button
                    type="button"
                    onClick={clearAllThreads}
                    className="w-full px-3 py-2 text-left text-sm text-destructive hover:bg-destructive/10"
                  >
                    Clear all chats
                  </button>
                </div>
              )}
              <input
                ref={importRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  void importFromFile(f);
                  e.currentTarget.value = "";
                }}
              />
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-7 px-5 py-8">
            {(activeThread?.messages ?? []).map((m, idx) => (
              <div
                key={m.id}
                className={cn(
                  "group flex w-full flex-col gap-1 animate-slide-in-up",
                  m.role === "user" ? "items-end" : "items-start"
                )}
              >
                <div
                  className={cn(
                    "relative max-w-[85%] text-sm leading-relaxed transition-all duration-200",
                    m.role === "user"
                      ? "rounded-2xl rounded-br-md bg-[var(--chat-bubble-user)] px-5 py-3.5 text-[var(--chat-bubble-user-foreground)] shadow-sm"
                      : "bg-transparent px-0 py-2 text-foreground"
                  )}
                >
                   {m.role === "assistant" && (
                     <div className="mb-1 flex items-center gap-2 text-[11px] font-medium text-muted-foreground/80 select-none">
                        <span className="h-1.5 w-1.5 rounded-full bg-foreground/50" />
                        <span>t3.chat</span>
                     </div>
                   )}
                  <div className="whitespace-pre-wrap min-h-[20px]">
                    {m.role === "assistant" ? (
                      m.content ? (
                        <Markdown content={m.content} />
                      ) : (
                        isStreaming && (
                          <div className="flex items-center gap-1 h-5 pt-1">
                            <div className="typing-dot h-1.5 w-1.5 rounded-full bg-foreground/50"></div>
                            <div className="typing-dot h-1.5 w-1.5 rounded-full bg-foreground/50"></div>
                            <div className="typing-dot h-1.5 w-1.5 rounded-full bg-foreground/50"></div>
                          </div>
                        )
                      )
                    ) : (
                      <>
                        {editingMessageId === m.id ? (
                          <div className="min-w-[260px] animate-fade-in">
                            <textarea
                              autoFocus
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              rows={3}
                              className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                            />
                            <div className="mt-2 flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={cancelEdit}
                                className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/30 hover:text-foreground"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => void saveEditAndRegenerate(idx)}
                                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                              >
                                Send
                              </button>
                            </div>
                          </div>
                        ) : (
                          m.content
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Message actions */}
                {editingMessageId !== m.id && m.content && (
                  <div
                    className={cn(
                      "flex items-center gap-2 px-2 opacity-0 transition-opacity group-hover:opacity-100",
                      m.role === "user" ? "justify-end" : "justify-start"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => void copyText(m.id, m.content)}
                      className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                      title={copiedId === m.id ? "Copied" : "Copy text"}
                    >
                      {copiedId === m.id ? (
                        <Check size={14} />
                      ) : (
                        <Copy size={14} />
                      )}
                    </button>
                    
                    {m.role === "user" ? (
                      <button
                        type="button"
                        onClick={() => beginEdit(m)}
                        className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                        title="Edit message"
                      >
                        <Pencil size={14} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void regenerateFromIndex(idx)}
                        disabled={isStreaming}
                        className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
                        title="Regenerate response"
                      >
                        <RotateCcw size={14} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            <div ref={endRef} className="h-4" />
          </div>
        </div>

        <div className="bg-transparent px-4 pb-6">
          <div className="mx-auto max-w-4xl">
            <form
              onSubmit={onSubmit}
              className="relative flex w-full flex-col rounded-[22px] border border-input bg-card/95 shadow-[var(--composer-shadow)] transition focus-within:border-ring focus-within:ring-1 focus-within:ring-ring"
            >
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder="Type your message here..."
                rows={1}
                className="min-h-[60px] w-full resize-none bg-transparent px-4 py-4 text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
                style={{ maxHeight: "200px" }}
              />
              <div className="flex items-center justify-between border-t border-border/80 px-3 pb-3 pt-2">
                <div className="flex items-center gap-2">
                  <div className="relative" ref={modelMenuRef}>
                    <button
                      type="button"
                      onClick={() => setModelMenuOpen((v) => !v)}
                      className="flex items-center gap-1.5 rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      aria-haspopup="listbox"
                      aria-expanded={modelMenuOpen}
                    >
                      <span>{MODELS.find((m) => m.id === state.model)?.label ?? "Model"}</span>
                      <ChevronDown size={12} className={cn("transition-transform", modelMenuOpen ? "rotate-180" : "")} />
                    </button>
                    {modelMenuOpen && (
                      <div
                        className="absolute bottom-[calc(100%+8px)] left-0 z-20 min-w-[180px] overflow-hidden rounded-xl border border-border bg-popover p-1 shadow-xl"
                        role="listbox"
                        aria-label="Model selector"
                      >
                        {MODELS.map((m) => {
                          const selected = state.model === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setState((s) => ({ ...s, model: m.id }));
                                setModelMenuOpen(false);
                              }}
                              className={cn(
                                "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                                selected
                                  ? "bg-secondary text-foreground"
                                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                              )}
                              role="option"
                              aria-selected={selected}
                            >
                              <span>{m.label}</span>
                              {selected ? <Check size={12} /> : null}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setWebSearchEnabled(!webSearchEnabled)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                      webSearchEnabled
                        ? "bg-brand/15 text-brand"
                        : "text-muted-foreground hover:bg-secondary"
                    )}
                  >
                    <Globe size={14} />
                    <span>Search</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"
                    aria-label="Attach"
                  >
                    <Paperclip size={16} />
                  </button>
                  <input
                    type="file"
                    multiple
                    ref={fileInputRef}
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        alert(`Selected ${e.target.files.length} file(s). Upload not implemented.`);
                      }
                      e.target.value = "";
                    }}
                  />
                </div>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stop}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-destructive text-destructive-foreground transition hover:bg-destructive/90"
                    aria-label="Stop"
                  >
                    <Square size={10} fill="currentColor" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-brand-foreground transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label="Send"
                  >
                    <ArrowUp size={18} strokeWidth={2.5} />
                  </button>
                )}
              </div>
            </form>
            <div className="mt-3 text-center">
              <p className="text-[10px] text-muted-foreground select-none">
                Make sure you agree to our <span className="underline">Terms</span> and our <span className="underline">Privacy Policy</span>.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/20"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 left-0 w-[280px] rounded-r-2xl border-r border-sidebar-border bg-sidebar">
            <div className="flex items-center justify-between px-4 py-3">
              <button
                type="button"
                onClick={createNewChat}
                className="group flex flex-1 items-center gap-2 rounded-xl border border-sidebar-border bg-sidebar-accent/50 px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent"
              >
                <Plus size={16} />
                <span>New chat</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="ml-2 inline-flex h-9 w-9 items-center justify-center rounded-md text-sidebar-muted hover:bg-sidebar-accent/30 hover:text-sidebar-foreground"
                aria-label="Close sidebar"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-4 pb-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sidebar-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search chats"
                className="w-full rounded-lg border border-sidebar-border bg-card/80 px-3 py-1.5 pl-9 text-sm text-sidebar-foreground placeholder:text-sidebar-muted focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            </div>

            <div className="h-[calc(100dvh-120px)] overflow-y-auto px-2 py-2">
              <div className="space-y-0.5">
                {filteredThreads.map((t) => (
                  <div
                    key={t.id}
                    className="group relative flex items-center gap-2 rounded-lg px-3 py-2 transition-colors hover:bg-sidebar-accent/50"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveThreadId(t.id)}
                      className={cn(
                        "flex-1 truncate text-left text-sm font-medium transition-colors",
                        t.id === activeThread?.id
                          ? "text-sidebar-foreground"
                          : "text-sidebar-muted group-hover:text-sidebar-foreground"
                      )}
                      title={t.title}
                    >
                      {t.title || "Untitled"}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePinThread(t.id);
                      }}
                      className={cn(
                        "text-sidebar-muted hover:text-sidebar-foreground",
                        t.pinned ? "text-primary" : ""
                      )}
                      title={t.pinned ? "Unpin chat" : "Pin chat"}
                    >
                      <Pin size={14} className={t.pinned ? "fill-current" : ""} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteThread(t.id);
                      }}
                      className="text-sidebar-muted hover:text-destructive"
                      title="Delete chat"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
