"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ExternalLink,
  GitBranch,
  Link2Off,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { IKanbanColumn, IKanbanGitHubLink } from "@/types";
import { useDeleteModal } from "@/context/delete-modal";
import { CustomDropdown } from "@/components/others/custom-dropdown";

interface CachedReposPayload {
  configured: boolean;
  installations: InstallationOption[];
  repositories: RepoOption[];
  fetchedAt: number;
}
let cachedRepos: CachedReposPayload | null = null;
const REPOS_CACHE_TTL_MS = 60_000;

interface RepoOption {
  id: string;
  name: string;
  fullName: string;
  owner: string;
  private: boolean;
  htmlUrl: string;
  description: string | null;
  openIssuesCount: number;
  installationId: string;
  accountLogin: string;
}

interface InstallationOption {
  installationId: string;
  accountLogin: string;
  accountAvatar: string | null;
  accountType: string;
}

export function GitHubIntegrationModal({
  open,
  boardId,
  topicId,
  columns,
  currentLink,
  onClose,
  onSynced,
}: {
  open: boolean;
  boardId: string;
  topicId: string;
  columns: IKanbanColumn[];
  currentLink: IKanbanGitHubLink | null;
  onClose: () => void;
  onSynced: (nextLink: IKanbanGitHubLink | null) => void;
}) {
  const { openModal: openDeleteModal } = useDeleteModal();
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [installations, setInstallations] = useState<InstallationOption[]>([]);
  const [repos, setRepos] = useState<RepoOption[]>([]);
  const [query, setQuery] = useState("");

  const [selectedRepoKey, setSelectedRepoKey] = useState<string>("");
  const [openColumnId, setOpenColumnId] = useState<string>("");
  const [doneColumnId, setDoneColumnId] = useState<string>("");
  const [prColumnId, setPrColumnId] = useState<string>("");
  const [syncPullRequests, setSyncPullRequests] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [includeClosed, setIncludeClosed] = useState(false);
  const [twoWaySync, setTwoWaySync] = useState(true);

  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const loadRepos = useCallback(async (bypassCache = false) => {
    if (
      !bypassCache &&
      cachedRepos &&
      Date.now() - cachedRepos.fetchedAt < REPOS_CACHE_TTL_MS
    ) {
      setConfigured(cachedRepos.configured);
      setInstallations(cachedRepos.installations);
      setRepos(cachedRepos.repositories);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/github/repos", {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        const next: CachedReposPayload = {
          configured: data.configured !== false,
          installations: Array.isArray(data.installations)
            ? data.installations
            : [],
          repositories: Array.isArray(data.repositories)
            ? data.repositories
            : [],
          fetchedAt: Date.now(),
        };
        cachedRepos = next;
        setConfigured(next.configured);
        setInstallations(next.installations);
        setRepos(next.repositories);
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void loadRepos();

    const defaultOpenCol = columns[0]?.id || "";
    const defaultDoneCol =
      columns.find((c) => /done|closed|complete/i.test(c.title))?.id ||
      columns[columns.length - 1]?.id ||
      "";

    setSelectedRepoKey(currentLink?.repoFullName || "");
    setOpenColumnId(currentLink?.openColumnId || defaultOpenCol);
    setDoneColumnId(currentLink?.doneColumnId || defaultDoneCol);
    setPrColumnId(currentLink?.prColumnId || currentLink?.openColumnId || defaultOpenCol);
    setSyncPullRequests(Boolean(currentLink?.syncPullRequests));
    setAutoSync(currentLink ? currentLink.autoSync : true);
    setIncludeClosed(currentLink ? currentLink.includeClosed : false);
    setTwoWaySync(currentLink ? currentLink.twoWaySync : true);
  }, [open, loadRepos, currentLink, columns]);

  const filteredRepos = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        (r.description || "").toLowerCase().includes(q)
    );
  }, [repos, query]);

  const selectedRepo = useMemo(
    () => repos.find((r) => r.fullName === selectedRepoKey) || null,
    [repos, selectedRepoKey]
  );

  if (!open) return null;

  function handleInstallGitHubApp() {
    const returnTo = window.location.pathname;
    window.location.href = `/api/github/connect?boardId=${encodeURIComponent(
      boardId
    )}&topicId=${encodeURIComponent(topicId)}&returnTo=${encodeURIComponent(
      returnTo
    )}`;
  }

  async function handleSaveConnection(e: React.FormEvent) {
    e.preventDefault();
    const targetOwner = selectedRepo?.owner || currentLink?.repoOwner;
    const targetName = selectedRepo?.name || currentLink?.repoName;
    const targetInstall =
      selectedRepo?.installationId || currentLink?.installationId;
    const targetRepoId = selectedRepo?.id || currentLink?.repoFullName || "";

    if (!targetOwner || !targetName || !targetInstall) {
      toast.error("Select a repository first.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/kanban/${boardId}/github`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicId,
          installationId: targetInstall,
          repoId: targetRepoId,
          repoOwner: targetOwner,
          repoName: targetName,
          openColumnId: openColumnId || null,
          doneColumnId: doneColumnId || null,
          prColumnId: prColumnId || openColumnId || null,
          syncPullRequests,
          autoSync,
          includeClosed,
          twoWaySync,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Could not connect repository.");
        return;
      }

      const syncedCount = data.sync?.totalIssues ?? 0;
      const createdCount = data.sync?.created ?? 0;
      toast.success(
        `Connected ${targetOwner}/${targetName} (${createdCount} new, ${syncedCount} total issues)`
      );
      onSynced(data.link);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleSyncNow() {
    setSyncing(true);
    try {
      const res = await fetch(`/api/kanban/${boardId}/github/sync`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicId, force: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Sync failed");
        return;
      }
      toast.success(
        `Synced ${data.totalIssues ?? 0} issues (${data.created ?? 0} new, ${data.updated ?? 0} updated)`
      );
      onSynced(
        currentLink
          ? {
              ...currentLink,
              lastSyncedAt: new Date().toISOString(),
              lastSyncCount: data.totalIssues ?? currentLink.lastSyncCount,
            }
          : null
      );
    } finally {
      setSyncing(false);
    }
  }

  function handleDisconnect() {
    openDeleteModal(
      "Disconnect GitHub Repo",
      `Disconnect <strong>${currentLink?.repoFullName || "this repository"}</strong>? Existing synced cards will stay on the board.`,
      async () => {
        setDisconnecting(true);
        try {
          const res = await fetch(
            `/api/kanban/${boardId}/github?topicId=${encodeURIComponent(
              topicId
            )}`,
            { method: "DELETE", credentials: "include" }
          );
          if (res.ok) {
            toast.success("GitHub repository disconnected");
            onSynced(null);
            onClose();
          } else {
            toast.error("Could not disconnect repository.");
          }
        } finally {
          setDisconnecting(false);
        }
      }
    );
  }

  return (
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-[#141a21]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-[22px] bg-white text-[#1c252e] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-400/20 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#1c252e] text-white">
              <GitBranch className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
                GitHub Issues Integration
              </h2>
              <p className="text-[0.72rem] text-[#637381]">
                Link 1 repository per board/topic &amp; auto-sync issues on open
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] bg-[#f4f6f8] text-[#637381] hover:text-[#1c252e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {!configured ? (
            <div className="rounded-2xl border border-[#ffab00]/40 bg-[#ffab00]/10 p-4 text-xs leading-relaxed text-[#7a4100]">
              <strong>GitHub App environment variables are missing.</strong>
              <p className="mt-1">
                Configure <code>GITHUB_APP_ID</code>,{" "}
                <code>GITHUB_APP_SLUG</code>, and{" "}
                <code>GITHUB_APP_PRIVATE_KEY</code> in your Vercel environment
                variables to enable repository linking.
              </p>
            </div>
          ) : (
            <>
              {/* Current Connected Banner */}
              {currentLink && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#00a76f]/30 bg-[#00a76f]/8 px-3.5 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#007867]">
                      <Sparkles className="h-3.5 w-3.5" />
                      Connected Repository
                    </div>
                    <a
                      href={`https://github.com/${currentLink.repoFullName}/issues`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 truncate font-mono text-xs font-bold text-[#1c252e] hover:text-[#00a76f]"
                    >
                      {currentLink.repoFullName}
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                    {currentLink.lastSyncedAt && (
                      <div className="mt-0.5 text-[0.7rem] text-[#637381]">
                        Last synced:{" "}
                        {new Date(currentLink.lastSyncedAt).toLocaleString()} (
                        {currentLink.lastSyncCount} issues)
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={() => void handleSyncNow()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#00a76f] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#007867] disabled:opacity-55"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
                      />
                      {syncing ? "Syncing..." : "Sync Now"}
                    </button>
                    <button
                      type="button"
                      disabled={disconnecting}
                      onClick={() => void handleDisconnect()}
                      title="Disconnect repository"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#ff5630]/35 bg-[#ff5630]/10 px-2.5 py-1.5 text-xs font-bold text-[#b71d18] hover:bg-[#ff5630]/15"
                    >
                      <Link2Off className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Install / Manage GitHub App Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-400/20 bg-[#f9fafb] px-3.5 py-3">
                <div className="text-xs">
                  <div className="font-bold text-[#1c252e]">
                    {installations.length > 0
                      ? `GitHub connected (${installations
                          .map((i) => `@${i.accountLogin}`)
                          .join(", ")})`
                      : "Install GitHub App to select repositories"}
                  </div>
                  <div className="text-[0.72rem] text-[#637381]">
                    Grant access only to the repositories you want on SSE Kanban.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleInstallGitHubApp}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#1c252e] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#00a76f]"
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  {installations.length > 0
                    ? "Add / Manage Repos"
                    : "Install GitHub App"}
                </button>
              </div>

              {/* Repo Picker + Sync Settings Form */}
              {(repos.length > 0 || currentLink) && (
                <form
                  id="gh-link-form"
                  onSubmit={handleSaveConnection}
                  className="space-y-4"
                >
                  {repos.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold text-[#454f5b]">
                          Select Repository (1 per board/topic)
                        </label>
                        <span className="text-[0.7rem] font-semibold text-[#637381]">
                          {repos.length} available
                        </span>
                      </div>

                      <div className="inline-flex w-full items-center gap-2 rounded-[10px] border border-slate-400/30 bg-white px-3 py-2 text-[#637381]">
                        <Search className="h-3.5 w-3.5 shrink-0" />
                        <input
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Search authorized repositories..."
                          className="w-full border-none bg-transparent text-xs text-[#1c252e] outline-none"
                        />
                      </div>

                      <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-400/20 bg-[#f9fafb] p-1.5">
                        {filteredRepos.map((repo) => {
                          const active = selectedRepoKey === repo.fullName;
                          return (
                            <button
                              key={repo.fullName}
                              type="button"
                              onClick={() => setSelectedRepoKey(repo.fullName)}
                              className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition ${
                                active
                                  ? "bg-[#00a76f]/12 text-[#007867]"
                                  : "bg-white text-[#1c252e] hover:bg-[#f4f6f8]"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate font-mono text-xs font-bold">
                                    {repo.fullName}
                                  </span>
                                  {repo.private && (
                                    <Lock className="h-3 w-3 shrink-0 text-[#637381]" />
                                  )}
                                </div>
                                {repo.description && (
                                  <div className="truncate text-[0.7rem] text-[#637381]">
                                    {repo.description}
                                  </div>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="rounded-md bg-[#f4f6f8] px-1.5 py-0.5 text-[0.68rem] font-bold text-[#637381]">
                                  {repo.openIssuesCount} open
                                </span>
                                {active && (
                                  <Check className="h-4 w-4 text-[#00a76f]" />
                                )}
                              </div>
                            </button>
                          );
                        })}
                        {filteredRepos.length === 0 && (
                          <div className="py-4 text-center text-xs text-[#637381]">
                            No repositories match &ldquo;{query}&rdquo;.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Column Mapping */}
                  {columns.length > 0 && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-1 text-xs font-bold text-[#454f5b]">
                        <span>Issue Opener Column</span>
                        <CustomDropdown
                          value={openColumnId}
                          onChange={setOpenColumnId}
                          options={columns.map((c) => ({
                            value: c.id,
                            label: c.title,
                          }))}
                        />
                      </div>

                      <div className="flex flex-col gap-1 text-xs font-bold text-[#454f5b]">
                        <span>Closed Issues Column</span>
                        <CustomDropdown
                          value={doneColumnId}
                          onChange={setDoneColumnId}
                          options={columns.map((c) => ({
                            value: c.id,
                            label: c.title,
                          }))}
                        />
                      </div>
                    </div>
                  )}

                  {/* Sync Toggles */}
                  <div className="space-y-2 rounded-2xl border border-slate-400/20 bg-[#f9fafb] p-3.5 text-xs">
                    <label className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={autoSync}
                        onChange={(e) => setAutoSync(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#00a76f]"
                      />
                      <span>
                        <strong className="text-[#1c252e]">
                          Auto-sync issues when board opens
                        </strong>
                        <span className="block text-[0.7rem] text-[#637381]">
                          Pulls latest GitHub issues automatically whenever the
                          board is loaded.
                        </span>
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={includeClosed}
                        onChange={(e) => setIncludeClosed(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#00a76f]"
                      />
                      <span>
                        <strong className="text-[#1c252e]">
                          Include closed issues
                        </strong>
                        <span className="block text-[0.7rem] text-[#637381]">
                          Also import closed GitHub issues into your Closed
                          Issues column.
                        </span>
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={syncPullRequests}
                        onChange={(e) => setSyncPullRequests(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#00a76f]"
                      />
                      <span>
                        <strong className="text-[#1c252e]">
                          Sync &amp; Manage Pull Requests
                        </strong>
                        <span className="block text-[0.7rem] text-[#637381]">
                          Import PRs as Kanban cards with merge, close/reopen, and
                          branch controls (requires Pull requests permission on GitHub App).
                        </span>
                      </span>
                    </label>

                    {syncPullRequests && columns.length > 0 && (
                      <div className="flex flex-col gap-1 pl-6 text-xs font-bold text-[#454f5b]">
                        <span>Pull Requests Column</span>
                        <CustomDropdown
                          value={prColumnId || openColumnId}
                          onChange={setPrColumnId}
                          options={columns.map((c) => ({
                            value: c.id,
                            label: c.title,
                          }))}
                        />
                      </div>
                    )}

                    <label className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={twoWaySync}
                        onChange={(e) => setTwoWaySync(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#00a76f]"
                      />
                      <span>
                        <strong className="text-[#1c252e]">
                          Two-way sync (SSE Kanban ↔ GitHub)
                        </strong>
                        <span className="block text-[0.7rem] text-[#637381]">
                          Only tasks created inside the Issue Opener column auto-create
                          GitHub issues. Other tasks stay local unless you click Create GitHub Issue.
                        </span>
                      </span>
                    </label>
                  </div>
                </form>
              )}

              {loading && (
                <div className="py-4 text-center text-xs text-[#637381]">
                  Loading GitHub installations...
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-400/20 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-[10px] border border-slate-400/35 bg-white px-4 py-2 text-xs font-bold text-[#1c252e] hover:bg-[#f4f6f8]"
          >
            Close
          </button>
          {configured && (repos.length > 0 || currentLink) && (
            <button
              type="submit"
              form="gh-link-form"
              disabled={saving || (!selectedRepoKey && !currentLink)}
              className="cursor-pointer rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#00a76f] disabled:opacity-50"
            >
              {saving
                ? "Linking & Syncing..."
                : currentLink
                  ? "Save & Sync"
                  : "Connect & Sync Issues"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
