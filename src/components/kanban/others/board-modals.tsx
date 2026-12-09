"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Copy,
  Globe,
  Link2,
  Lock,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CustomDropdown } from "@/components/others/custom-dropdown";

export interface BoardMemberRow {
  memberId: string;
  userId: string | null;
  name: string;
  username: string | null;
  email: string | null;
  image: string | null;
  role: "owner" | "editor" | "viewer";
  isPending: boolean;
}

export function EditBoardDetailsModal({
  open,
  boardId,
  initialTitle,
  initialDescription,
  initialVisibility,
  onClose,
  onSaved,
}: {
  open: boolean;
  boardId: string;
  initialTitle: string;
  initialDescription: string;
  initialVisibility: "public" | "private" | "unlisted";
  onClose: () => void;
  onSaved: (updated: {
    title: string;
    description: string;
    visibility: "public" | "private" | "unlisted";
  }) => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [visibility, setVisibility] = useState<"public" | "private" | "unlisted">(
    initialVisibility
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(initialTitle);
      setDescription(initialDescription);
      setVisibility(initialVisibility);
    }
  }, [open, initialTitle, initialDescription, initialVisibility]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/kanban/${boardId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          visibility,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Could not update board details.");
        return;
      }
      toast.success("Board details updated");
      onSaved({
        title: title.trim(),
        description: description.trim(),
        visibility,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-[#141a21]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[20px] bg-white p-5.5 text-[#1c252e] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
            Edit Board Details
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] bg-[#f4f6f8] text-[#637381] hover:text-[#1c252e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
            Board Title *
            <input
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-[10px] border border-slate-400/35 bg-white px-3 py-2.5 text-sm font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
            Description
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this board for?"
              className="rounded-[10px] border border-slate-400/35 bg-white px-3 py-2.5 text-sm font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
            />
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-[#454f5b]">Visibility</span>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  {
                    value: "public",
                    label: "Public",
                    desc: "Visible on your /u/username page without login (read-only for visitors).",
                    icon: Globe,
                  },
                  {
                    value: "unlisted",
                    label: "Unlisted",
                    desc: "Anyone with the link can view without login. Only invited people can edit.",
                    icon: Link2,
                  },
                  {
                    value: "private",
                    label: "Private",
                    desc: "Only you and invited collaborators can view or edit.",
                    icon: Lock,
                  },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = visibility === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setVisibility(opt.value)}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-[#00a76f] bg-[#00a76f]/8"
                        : "border-slate-400/25 bg-white hover:bg-[#f9fafb]"
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        active ? "text-[#00a76f]" : "text-[#637381]"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#1c252e]">
                        {opt.label}
                      </div>
                      <div className="text-[0.72rem] leading-snug text-[#637381]">
                        {opt.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-[10px] border border-slate-400/35 bg-white px-4 py-2 text-xs font-bold text-[#1c252e] hover:bg-[#f4f6f8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#00a76f] disabled:opacity-55"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function InviteBoardMembersModal({
  open,
  boardId,
  boardTitle,
  shareUrl,
  onClose,
}: {
  open: boolean;
  boardId: string;
  boardTitle: string;
  shareUrl?: string;
  onClose: () => void;
}) {
  const [members, setMembers] = useState<BoardMemberRow[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [inviting, setInviting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    if (!boardId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/kanban/${boardId}/members`, {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setMembers(Array.isArray(data.members) ? data.members : []);
        setCanManage(Boolean(data.canManage));
      }
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    if (open) void loadMembers();
  }, [open, loadMembers]);

  if (!open) return null;

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = identifier.trim();
    if (!cleaned || inviting) return;
    setInviting(true);
    try {
      const res = await fetch(`/api/kanban/${boardId}/members`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Could not invite user.");
        return;
      }
      toast.success(`Invited ${data.member?.name || cleaned} as editor`);
      setIdentifier("");
      await loadMembers();
    } finally {
      setInviting(false);
    }
  }

  async function handleRemove(member: BoardMemberRow) {
    setBusyId(member.memberId);
    try {
      const res = await fetch(
        `/api/kanban/${boardId}/members?memberId=${encodeURIComponent(
          member.memberId
        )}`,
        { method: "DELETE", credentials: "include" }
      );
      if (res.ok) {
        toast.success(`Removed ${member.name}`);
        setMembers((prev) => prev.filter((m) => m.memberId !== member.memberId));
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error(d.message || "Could not remove member.");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCopyLink() {
    const link = shareUrl
      ? `${window.location.origin}${shareUrl}`
      : window.location.href;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Board link copied");
    } catch {
      toast.error("Could not copy link");
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-[#141a21]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[20px] bg-white p-5.5 text-[#1c252e] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
              <Users className="h-4.5 w-4.5 text-[#00a76f]" />
              People &amp; Invites
            </h2>
            <p className="truncate text-xs text-[#637381]">{boardTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-[#f4f6f8] text-[#637381] hover:text-[#1c252e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {canManage && (
          <form onSubmit={handleInvite} className="mb-4 flex gap-2">
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="SSE @username or email..."
              className="min-w-0 flex-1 rounded-[10px] border border-slate-400/35 bg-white px-3 py-2 text-xs text-[#1c252e] outline-none focus:border-[#00a76f]"
            />
            <button
              type="submit"
              disabled={!identifier.trim() || inviting}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#1c252e] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#00a76f] disabled:opacity-50"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {inviting ? "Inviting..." : "Invite"}
            </button>
          </form>
        )}

        <p className="mb-3 text-[0.72rem] leading-relaxed text-[#637381]">
          Only the board owner and invited people can edit columns, tasks, or be
          assigned. Invited boards automatically appear on their dashboard.
        </p>

        <div className="max-h-64 space-y-2 overflow-y-auto pr-0.5">
          {loading ? (
            <div className="py-6 text-center text-xs text-[#637381]">
              Loading people...
            </div>
          ) : (
            members.map((m) => (
              <div
                key={m.memberId}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-400/20 bg-[#f9fafb] px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {m.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.image}
                      alt={m.name}
                      className="h-8 w-8 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1c252e] text-[0.7rem] font-extrabold text-white">
                      {m.name.replace(/^@/, "").slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-[#1c252e]">
                        {m.name}
                      </span>
                      {m.isPending && (
                        <span className="shrink-0 rounded-full bg-[#ffab00]/20 px-1.5 py-0.5 text-[0.65rem] font-bold text-[#b76e00]">
                          Invited
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[0.72rem] text-[#637381]">
                      {m.username ? `@${m.username}` : m.email || "Editor"}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[0.68rem] font-bold capitalize ${
                      m.role === "owner"
                        ? "bg-[#00a76f]/12 text-[#007867]"
                        : "bg-slate-400/15 text-[#454f5b]"
                    }`}
                  >
                    {m.role}
                  </span>
                  {canManage && m.role !== "owner" && (
                    <button
                      type="button"
                      disabled={busyId === m.memberId}
                      onClick={() => void handleRemove(m)}
                      title="Remove collaborator"
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#919eab] hover:bg-[#ff5630]/12 hover:text-[#b71d18]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-400/20 pt-3">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-slate-400/35 bg-white px-3 py-1.5 text-xs font-bold text-[#1c252e] hover:bg-[#f4f6f8]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Link
          </button>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-[10px] bg-[#1c252e] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#00a76f]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export function EditTopicDetailsModal({
  open,
  boardId,
  topicId,
  initialName,
  initialDescription,
  initialStatus,
  onClose,
  onSaved,
}: {
  open: boolean;
  boardId: string;
  topicId: string;
  initialName: string;
  initialDescription: string;
  initialStatus: "open" | "closed";
  onClose: () => void;
  onSaved: (updated: {
    name: string;
    description: string | null;
    status: "open" | "closed";
  }) => void;
}) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [status, setStatus] = useState<"open" | "closed">(initialStatus);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setDescription(initialDescription);
      setStatus(initialStatus);
    }
  }, [open, initialName, initialDescription, initialStatus]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/kanban/${boardId}/${topicId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Could not update topic.");
        return;
      }
      toast.success("Topic updated");
      onSaved({
        name: name.trim(),
        description: description.trim() || null,
        status,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-[#141a21]/55 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-[20px] bg-white p-5.5 text-[#1c252e] shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
            Edit Topic Details
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] bg-[#f4f6f8] text-[#637381] hover:text-[#1c252e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
            Topic Name *
            <input
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-[10px] border border-slate-400/35 bg-white px-3 py-2.5 text-sm font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
            Description
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional topic notes..."
              className="rounded-[10px] border border-slate-400/35 bg-white px-3 py-2.5 text-sm font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
            />
          </label>

          <div className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
            <span>Status</span>
            <CustomDropdown
              value={status}
              onChange={(val) => setStatus(val === "closed" ? "closed" : "open")}
              options={[
                { value: "open", label: "Open", description: "Active sprint or topic" },
                { value: "closed", label: "Closed", description: "Completed or archived topic" },
              ]}
            />
          </div>

          <div className="mt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-[10px] border border-slate-400/35 bg-white px-4 py-2 text-xs font-bold text-[#1c252e] hover:bg-[#f4f6f8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#00a76f] disabled:opacity-55"
            >
              {saving ? "Saving..." : "Save Topic"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
