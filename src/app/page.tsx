"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Columns3,
  FolderKanban,
  Globe,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getUserSession } from "@/context/session";
import { getSocketUrl } from "@/lib/socket";
import "../style/home.css";

interface BoardSummary {
  id: string;
  title: string;
  description: string;
  type: "board" | "topic";
  visibility: "public" | "private" | "unlisted";
  isOwner: boolean;
  topicCount: number;
  columnCount: number;
  taskCount: number;
  updatedAt: string;
  url: string;
}

export default function HomePage() {
  const router = useRouter();
  const { user, isLoading, signIn, signOut } = getUserSession();

  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [loadingBoards, setLoadingBoards] = useState(false);
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "board" | "topic">("all");
  const [socketHealthy, setSocketHealthy] = useState<
    "checking" | "online" | "offline"
  >("checking");
  const [authError, setAuthError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [boardType, setBoardType] = useState<"board" | "topic">("board");
  const [visibility, setVisibility] = useState<"public" | "private" | "unlisted">(
    "public"
  );
  const [creating, setCreating] = useState(false);

  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const err = params.get("authError");
    if (err) {
      setAuthError(`SSE Accounts sign-in could not complete (${err}).`);
    }
  }, []);

  const loadBoards = useCallback(async () => {
    if (!user) return;
    setLoadingBoards(true);
    try {
      const res = await fetch("/api/kanban", {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const data = (await res.json()) as BoardSummary[];
        setBoards(Array.isArray(data) ? data : []);
      }
    } catch {
      toast.error("Could not load Kanban boards.");
    } finally {
      setLoadingBoards(false);
    }
  }, [user]);

  useEffect(() => {
    void loadBoards();
  }, [loadBoards]);

  useEffect(() => {
    const socketUrl = getSocketUrl();
    if (!socketUrl) {
      setSocketHealthy("offline");
      return;
    }
    fetch(`${socketUrl}/health`, { cache: "no-store" })
      .then((r) => setSocketHealthy(r.ok ? "online" : "offline"))
      .catch(() => setSocketHealthy("offline"));
  }, []);

  async function handleCreateBoard(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/kanban/create", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          type: boardType,
          visibility,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Could not create board.");
        return;
      }
      toast.success(`Board "${name.trim()}" created`);
      setShowCreate(false);
      setName("");
      setDescription("");
      if (data.url) {
        router.push(data.url);
      } else {
        await loadBoards();
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteBoard(board: BoardSummary) {
    if (!confirm(`Delete board "${board.title}" and all its tasks?`)) return;
    const res = await fetch(`/api/kanban/${board.id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) {
      toast.success(`Deleted "${board.title}"`);
      setBoards((prev) => prev.filter((b) => b.id !== board.id));
    } else {
      toast.error("Could not delete board.");
    }
  }

  async function handleDeleteAllBoards() {
    setClearingAll(true);
    try {
      const isAdmin = user?.role === "admin" || user?.role === "head";
      const res = await fetch(isAdmin ? "/api/kanban?all=1" : "/api/kanban", {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Deleted ${data.deletedCount ?? 0} previous board(s).`);
        setShowClearConfirm(false);
        await loadBoards();
      } else {
        toast.error(data.message || "Failed to delete boards.");
      }
    } finally {
      setClearingAll(false);
    }
  }

  const filteredBoards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return boards.filter((b) => {
      if (filterType !== "all" && b.type !== filterType) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        (b.description || "").toLowerCase().includes(q)
      );
    });
  }, [boards, query, filterType]);

  const totalTasks = useMemo(
    () => boards.reduce((sum, b) => sum + b.taskCount, 0),
    [boards]
  );

  return (
    <div className="sse-home-root">
      <header className="sse-home-nav">
        <div className="sse-home-nav-inner">
          <Link href="/" className="sse-home-brand">
            <span className="sse-home-brand-icon">
              <Columns3 size={18} />
            </span>
            <div>
              <div className="sse-home-brand-title">SSE Kanban</div>
              <div className="sse-home-brand-sub">Real-Time Boards</div>
            </div>
          </Link>

          <div className="sse-home-nav-actions">
            <span className={`sse-socket-pill sse-socket-${socketHealthy}`}>
              <Radio size={12} />
              {socketHealthy === "online"
                ? "Socket Live"
                : socketHealthy === "checking"
                  ? "Checking Sync"
                  : "Sync Offline"}
            </span>

            {isLoading ? (
              <div className="sse-pill-skeleton" />
            ) : user ? (
              <div className="sse-user-chip">
                {user.image ? (
                  <img
                    src={user.image}
                    alt={user.name}
                    className="sse-user-avatar"
                  />
                ) : (
                  <span className="sse-user-initials">
                    {user.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="sse-user-name">{user.name}</span>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="sse-icon-btn"
                  title="Sign out"
                >
                  <LogOut size={15} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => signIn("/")}
                className="sse-btn-primary"
              >
                <LogIn size={15} />
                Sign in with SSE Accounts
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="sse-home-container">
        {authError && (
          <div className="sse-error-banner">
            <span>{authError}</span>
            <button
              type="button"
              className="sse-icon-btn"
              onClick={() => setAuthError(null)}
            >
              <X size={15} />
            </button>
          </div>
        )}

        {!user && !isLoading ? (
          <section className="sse-hero-grid">
            <div className="sse-hero-copy">
              <span className="sse-badge-emerald">
                <Sparkles size={13} />
                Powered by SSE Accounts SSO
              </span>
              <h1 className="sse-hero-title">
                Organize sprints, tasks &amp; teams in real time.
              </h1>
              <p className="sse-hero-desc">
                Sign in once with your SSE Account to create drag-and-drop Kanban
                boards backed by a dedicated Render Socket.IO server for instant
                previews, live locks, and real-time sync.
              </p>

              <div className="sse-hero-cta">
                <button
                  type="button"
                  onClick={() => signIn("/")}
                  className="sse-btn-primary sse-btn-lg"
                >
                  <ShieldCheck size={17} />
                  Continue with SSE Accounts
                  <ArrowRight size={16} />
                </button>
              </div>

              <div className="sse-feature-row">
                <div className="sse-feature-card">
                  <ShieldCheck size={18} color="#00A76F" />
                  <h3>Unified SSE SSO</h3>
                  <p>OAuth 2.1 + PKCE sign-in directly via SSE Accounts.</p>
                </div>
                <div className="sse-feature-card">
                  <Radio size={18} color="#00B8D9" />
                  <h3>Render Socket Backend</h3>
                  <p>Throttled previews, room presence, and auto-expiring locks.</p>
                </div>
                <div className="sse-feature-card">
                  <FolderKanban size={18} color="#8E33FF" />
                  <h3>Minimal Kanban View</h3>
                  <p>Clean drag-and-drop columns, drawers, and comments.</p>
                </div>
              </div>
            </div>

            <div className="sse-preview-shell">
              <div className="sse-preview-col">
                <div className="sse-preview-col-head">
                  <span className="sse-preview-count">2</span>
                  <span>To Do</span>
                </div>
                <div className="sse-preview-task">
                  <span className="sse-prio-dot high" />
                  <div className="sse-preview-task-title">
                    Connect SSE Accounts SSO
                  </div>
                  <div className="sse-preview-tags">
                    <span>OAuth 2.1</span>
                    <span>PKCE</span>
                  </div>
                </div>
                <div className="sse-preview-task">
                  <span className="sse-prio-dot medium" />
                  <div className="sse-preview-task-title">
                    Deploy Socket Server on Render
                  </div>
                  <div className="sse-preview-tags">
                    <span>Socket.IO</span>
                  </div>
                </div>
              </div>
              <div className="sse-preview-col">
                <div className="sse-preview-col-head">
                  <span className="sse-preview-count">1</span>
                  <span>In Progress</span>
                </div>
                <div className="sse-preview-task active">
                  <span className="sse-prio-dot low" />
                  <div className="sse-preview-task-title">
                    Live Drag &amp; Drop Sync
                  </div>
                  <div className="sse-preview-tags">
                    <span>Real-time</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="sse-workspace">
            <div className="sse-workspace-header">
              <div>
                <h1 className="sse-workspace-title">
                  Welcome back, {user?.name || "Member"}
                </h1>
                <p className="sse-workspace-sub">
                  Create a fresh board or open any active SSE Kanban workspace.
                </p>
              </div>
              <div className="sse-workspace-buttons">
                {boards.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(true)}
                    className="sse-btn-danger"
                  >
                    <Trash2 size={15} />
                    Delete All Boards
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="sse-btn-primary"
                >
                  <Plus size={16} />
                  New Board
                </button>
              </div>
            </div>

            <div className="sse-stats-grid">
              <div className="sse-stat-card">
                <span className="sse-stat-label">Total Boards</span>
                <strong className="sse-stat-value">{boards.length}</strong>
              </div>
              <div className="sse-stat-card">
                <span className="sse-stat-label">Active Tasks</span>
                <strong className="sse-stat-value">{totalTasks}</strong>
              </div>
              <div className="sse-stat-card">
                <span className="sse-stat-label">Identity Provider</span>
                <strong className="sse-stat-value emerald">
                  <CheckCircle2 size={18} /> SSE Accounts
                </strong>
              </div>
            </div>

            <div className="sse-toolbar">
              <div className="sse-filter-tabs">
                {(["all", "board", "topic"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterType(t)}
                    className={`sse-tab-btn ${filterType === t ? "active" : ""}`}
                  >
                    {t === "all"
                      ? "All Boards"
                      : t === "board"
                        ? "Direct Boards"
                        : "Topic Boards"}
                  </button>
                ))}
              </div>
              <div className="sse-search-wrap">
                <Search size={15} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search boards..."
                />
              </div>
            </div>

            {loadingBoards ? (
              <div className="sse-boards-grid">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="sse-board-skeleton" />
                ))}
              </div>
            ) : filteredBoards.length === 0 ? (
              <div className="sse-empty-state">
                <Columns3 size={36} color="#00A76F" />
                <h3>No Kanban boards yet</h3>
                <p>Start fresh by creating your first Kanban board.</p>
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="sse-btn-primary"
                >
                  <Plus size={15} />
                  Create First Board
                </button>
              </div>
            ) : (
              <div className="sse-boards-grid">
                {filteredBoards.map((board) => (
                  <div key={board.id} className="sse-board-card">
                    <div className="sse-board-card-top">
                      <span className="sse-type-chip">
                        {board.type === "board" ? (
                          <Columns3 size={12} />
                        ) : (
                          <Layers size={12} />
                        )}
                        {board.type === "board" ? "Board" : "Multi-Topic"}
                      </span>
                      <div className="sse-board-card-meta">
                        <span className="sse-vis-chip">
                          {board.visibility === "private" ? (
                            <Lock size={11} />
                          ) : (
                            <Globe size={11} />
                          )}
                          {board.visibility}
                        </span>
                        {board.isOwner && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteBoard(board)}
                            className="sse-card-del"
                            title="Delete board"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <h3 className="sse-board-title">{board.title}</h3>
                    <p className="sse-board-desc">
                      {board.description || "Collaborative SSE Kanban workspace."}
                    </p>

                    <div className="sse-board-footer">
                      <span className="sse-board-counts">
                        {board.columnCount} cols · {board.taskCount} tasks
                      </span>
                      <Link href={board.url} className="sse-open-link">
                        Open Kanban <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {showCreate && (
        <div className="sse-modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="sse-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="sse-modal-head">
              <h2>Create New Kanban Board</h2>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateBoard} className="sse-modal-form">
              <label>
                Board Name *
                <input
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. SSE Product Roadmap"
                />
              </label>
              <label>
                Description
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional summary of this board..."
                />
              </label>
              <div className="sse-modal-row">
                <label>
                  Layout Type
                  <select
                    value={boardType}
                    onChange={(e) =>
                      setBoardType(e.target.value as "board" | "topic")
                    }
                  >
                    <option value="board">Direct Kanban Board</option>
                    <option value="topic">Multi-Topic Workspace</option>
                  </select>
                </label>
                <label>
                  Visibility
                  <select
                    value={visibility}
                    onChange={(e) =>
                      setVisibility(
                        e.target.value as "public" | "private" | "unlisted"
                      )
                    }
                  >
                    <option value="public">Public (Workspace)</option>
                    <option value="private">Private (Only Me)</option>
                    <option value="unlisted">Unlisted (Link Only)</option>
                  </select>
                </label>
              </div>
              <div className="sse-modal-actions">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="sse-btn-ghost"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="sse-btn-primary"
                >
                  {creating ? "Creating..." : "Create Board"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showClearConfirm && (
        <div
          className="sse-modal-backdrop"
          onClick={() => setShowClearConfirm(false)}
        >
          <div className="sse-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="sse-modal-head">
              <h2>Delete All Previous Boards?</h2>
              <button type="button" onClick={() => setShowClearConfirm(false)}>
                <X size={18} />
              </button>
            </div>
            <p className="sse-modal-body-text">
              This will permanently remove all previous boards, topics, columns,
              tasks, and comments from MongoDB so you can start with a clean
              slate.
            </p>
            <div className="sse-modal-actions">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="sse-btn-ghost"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingAll}
                onClick={() => void handleDeleteAllBoards()}
                className="sse-btn-danger-solid"
              >
                {clearingAll ? "Deleting..." : "Yes, Delete All"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
