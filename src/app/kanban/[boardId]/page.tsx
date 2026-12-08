"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Columns3, Layers, Plus, X } from "lucide-react";
import { toast } from "sonner";
import "../../../style/home.css";

interface TopicItem {
  id: string;
  name: string;
  description: string | null;
  status: string;
  _count?: { columns: number };
  columns?: Array<{ _count: { tasks: number } }>;
}

interface BoardDetail {
  id: string;
  title: string;
  description: string;
  topic: TopicItem[];
}

export default function BoardTopicsPage() {
  const params = useParams<{ boardId: string }>();
  const router = useRouter();
  const boardId = params?.boardId || "";

  const [board, setBoard] = useState<BoardDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [topicName, setTopicName] = useState("");
  const [topicDesc, setTopicDesc] = useState("");
  const [creating, setCreating] = useState(false);

  const loadBoard = useCallback(async () => {
    if (!boardId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/kanban/${boardId}`, {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const data = (await res.json()) as BoardDetail;
        setBoard(data);
      } else {
        setBoard(null);
      }
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  async function handleCreateTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!topicName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch(`/api/kanban/${boardId}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: topicName.trim(),
          description: topicDesc.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Could not create topic.");
        return;
      }
      toast.success(`Topic "${topicName.trim()}" created`);
      setShowCreate(false);
      setTopicName("");
      setTopicDesc("");
      if (data.url) router.push(data.url);
      else await loadBoard();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="sse-home-root">
      <header className="sse-home-nav">
        <div className="sse-home-nav-inner">
          <Link href="/" className="sse-btn-ghost">
            <ArrowLeft size={15} />
            All Boards
          </Link>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="sse-btn-primary"
          >
            <Plus size={15} />
            New Topic
          </button>
        </div>
      </header>

      <main className="sse-home-container">
        {loading ? (
          <div className="sse-boards-grid">
            {[0, 1, 2].map((n) => (
              <div key={n} className="sse-board-skeleton" />
            ))}
          </div>
        ) : !board ? (
          <div className="sse-empty-state">
            <Layers size={34} color="#ff5630" />
            <h3>Board not found</h3>
            <Link href="/" className="sse-btn-primary">
              Back to Home
            </Link>
          </div>
        ) : (
          <div className="sse-workspace">
            <div className="sse-workspace-header">
              <div>
                <h1 className="sse-workspace-title">{board.title}</h1>
                <p className="sse-workspace-sub">
                  {board.description || "Select a topic to open its Kanban board."}
                </p>
              </div>
            </div>

            {board.topic.length === 0 ? (
              <div className="sse-empty-state">
                <Columns3 size={34} color="#00A76F" />
                <h3>No topics yet</h3>
                <p>Create your first topic to start adding columns and tasks.</p>
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="sse-btn-primary"
                >
                  <Plus size={15} />
                  Create Topic
                </button>
              </div>
            ) : (
              <div className="sse-boards-grid">
                {board.topic.map((t) => {
                  const colCount = t._count?.columns ?? 0;
                  const taskCount = (t.columns || []).reduce(
                    (acc, c) => acc + c._count.tasks,
                    0
                  );
                  return (
                    <div key={t.id} className="sse-board-card">
                      <div className="sse-board-card-top">
                        <span className="sse-type-chip">
                          <Layers size={12} />
                          {t.status}
                        </span>
                      </div>
                      <h3 className="sse-board-title">{t.name}</h3>
                      <p className="sse-board-desc">
                        {t.description || "Kanban topic workspace."}
                      </p>
                      <div className="sse-board-footer">
                        <span className="sse-board-counts">
                          {colCount} cols · {taskCount} tasks
                        </span>
                        <Link
                          href={`/kanban/${board.id}/${t.id}`}
                          className="sse-open-link"
                        >
                          Open Board <ArrowRight size={14} />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {showCreate && (
        <div className="sse-modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="sse-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="sse-modal-head">
              <h2>Create Topic</h2>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateTopic} className="sse-modal-form">
              <label>
                Topic Name *
                <input
                  required
                  minLength={2}
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder="e.g. Sprint 14"
                />
              </label>
              <label>
                Description
                <textarea
                  rows={2}
                  value={topicDesc}
                  onChange={(e) => setTopicDesc(e.target.value)}
                  placeholder="Optional topic notes..."
                />
              </label>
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
                  {creating ? "Creating..." : "Create Topic"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
