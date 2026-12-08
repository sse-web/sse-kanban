"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Columns3, Layers, Plus, X } from "lucide-react";
import { toast } from "sonner";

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
    <div className="min-h-screen bg-[radial-gradient(circle_at_12%_0%,rgba(0,167,111,0.08),transparent_36%),#ffffff] text-[#1c252e]">
      <header className="sticky top-0 z-30 border-b border-slate-400/20 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-slate-400/35 bg-white px-3.5 py-2 text-xs font-bold text-[#1c252e] no-underline transition hover:bg-[#f4f6f8]"
          >
            <ArrowLeft className="h-4 w-4" />
            All Boards
          </Link>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(28,37,46,0.35)] transition hover:bg-[#00a76f]"
          >
            <Plus className="h-4 w-4" />
            New Topic
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-16 pt-9">
        {loading ? (
          <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-[18px] bg-[#f4f6f8]"
              />
            ))}
          </div>
        ) : !board ? (
          <div className="flex flex-col items-center gap-3 rounded-[20px] border-[1.5px] border-dashed border-slate-400/35 bg-[#f9fafb] px-5 py-14 text-center">
            <Layers className="h-9 w-9 text-[#ff5630]" />
            <h3 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
              Board not found
            </h3>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white no-underline hover:bg-[#00a76f]"
            >
              Back to Home
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div>
              <h1 className="font-[family-name:var(--font-heading)] text-[clamp(1.55rem,2.8vw,2.1rem)] font-extrabold text-[#1c252e]">
                {board.title}
              </h1>
              <p className="mt-1.5 text-sm text-[#637381]">
                {board.description || "Select a topic to open its Kanban board."}
              </p>
            </div>

            {board.topic.length === 0 ? (
              <div className="flex flex-col items-center gap-2.5 rounded-[20px] border-[1.5px] border-dashed border-slate-400/35 bg-[#f9fafb] px-5 py-14 text-center">
                <Columns3 className="h-9 w-9 text-[#00a76f]" />
                <h3 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                  No topics yet
                </h3>
                <p className="mb-2 text-sm text-[#637381]">
                  Create your first topic to start adding columns and tasks.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white hover:bg-[#00a76f]"
                >
                  <Plus className="h-4 w-4" />
                  Create Topic
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
                {board.topic.map((t) => {
                  const colCount = t._count?.columns ?? 0;
                  const taskCount = (t.columns || []).reduce(
                    (acc, c) => acc + c._count.tasks,
                    0
                  );
                  return (
                    <div
                      key={t.id}
                      className="flex flex-col gap-2.5 rounded-[18px] border border-slate-400/25 bg-white p-4.5 shadow-[0_10px_24px_-16px_rgba(28,37,46,0.2)] transition hover:-translate-y-0.5 hover:border-[#00a76f]/55"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#00a76f]/12 px-2 py-1 text-[0.72rem] font-bold capitalize text-[#007867]">
                          <Layers className="h-3 w-3" />
                          {t.status}
                        </span>
                      </div>
                      <h3 className="mt-1 font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                        {t.name}
                      </h3>
                      <p className="flex-1 text-xs leading-relaxed text-[#637381]">
                        {t.description || "Kanban topic workspace."}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2 border-t border-dashed border-slate-400/25 pt-3">
                        <span className="text-xs font-bold text-[#637381]">
                          {colCount} cols · {taskCount} tasks
                        </span>
                        <Link
                          href={`/kanban/${board.id}/${t.id}`}
                          className="inline-flex items-center gap-1 text-xs font-extrabold text-[#00a76f] no-underline hover:text-[#007867]"
                        >
                          Open Board
                          <ArrowRight className="h-3.5 w-3.5" />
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141a21]/55 p-4 backdrop-blur-xs"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="w-full max-w-md rounded-[20px] bg-white p-5.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                Create Topic
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] bg-[#f4f6f8] text-[#637381]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTopic} className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
                Topic Name *
                <input
                  required
                  minLength={2}
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder="e.g. Sprint 14"
                  className="rounded-[10px] border border-slate-400/35 bg-white px-3 py-2.5 text-sm font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
                Description
                <textarea
                  rows={2}
                  value={topicDesc}
                  onChange={(e) => setTopicDesc(e.target.value)}
                  placeholder="Optional topic notes..."
                  className="rounded-[10px] border border-slate-400/35 bg-white px-3 py-2.5 text-sm font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
                />
              </label>
              <div className="mt-1.5 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="cursor-pointer rounded-[10px] border border-slate-400/35 bg-white px-4 py-2 text-xs font-bold text-[#1c252e] hover:bg-[#f4f6f8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="cursor-pointer rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white hover:bg-[#00a76f] disabled:opacity-55"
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
