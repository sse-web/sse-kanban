import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  GitBranch,
  GitPullRequest,
  LogIn,
  MoreVertical,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { AppLauncher } from "@/components/others/app-launcher";
import { BackButton } from "@/components/others/back-button";
import { useGlobalSelect } from "@/components/others/mui/select";
import { useDeleteModal } from "@/context/delete-modal";
import { getUserSession } from "@/context/session";
import { useDispatch, useSelector } from "@/store";
import { actions as kanbanActions, setTopic } from "@/store/slice/kanban";
import { emitKanbanMutation } from "@/lib/socket";
import { GitHubIntegrationModal } from "@/components/kanban/others/github-modal";
import {
  EditBoardDetailsModal,
  EditTopicDetailsModal,
  InviteBoardMembersModal,
} from "@/components/kanban/others/board-modals";

interface BoardHeaderProps {
  boardId: string;
  topicId?: string;
  title: string;
  fixedColumn: boolean;
  setFixedColumn: React.Dispatch<React.SetStateAction<boolean>>;
}

export default function BoardHeader(props: BoardHeaderProps) {
  const router = useRouter();
  const dispatch = useDispatch();
  const { openSelect } = useGlobalSelect();
  const { openModal } = useDeleteModal();
  const { user, signIn } = getUserSession();
  const { access, board, currentTopic, githubLink } = useSelector(
    (state) => state.kanban
  );

  const [showEditModal, setShowEditModal] = useState(false);
  const [showEditTopicModal, setShowEditTopicModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showGitHubModal, setShowGitHubModal] = useState(false);
  const [syncingGh, setSyncingGh] = useState(false);

  const canEdit = Boolean(access?.canEdit);
  const canManage = Boolean(access?.canManage);
  const resolvedTopicId = props.topicId || currentTopic?.id || "";

  // Smart fallback: 1 level up to /kanban/[boardId] for multi-topic boards, or / for direct boards
  const backFallback =
    access?.boardType === "topic" ? `/kanban/${props.boardId}` : "/";

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("githubConnected") === "1") {
      setShowGitHubModal(true);
      toast.success("GitHub App connected! Pick a repository to sync issues.");
      params.delete("githubConnected");
      params.delete("installationId");
      const clean = `${window.location.pathname}${
        params.toString() ? `?${params.toString()}` : ""
      }`;
      window.history.replaceState({}, "", clean);
    } else if (params.get("githubError")) {
      toast.error(`GitHub connection error (${params.get("githubError")})`);
      params.delete("githubError");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const handleQuickGitHubSync = async () => {
    if (!resolvedTopicId || syncingGh) return;
    setSyncingGh(true);
    try {
      const res = await fetch(`/api/kanban/${props.boardId}/github/sync`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicId: resolvedTopicId, force: canEdit }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "GitHub sync failed");
        return;
      }
      if (data.synced) {
        dispatch(setTopic(props.boardId, resolvedTopicId));
        emitKanbanMutation("github:sync", resolvedTopicId);
        toast.success(
          `Synced ${data.totalIssues ?? 0} GitHub items (${data.created ?? 0} new, ${data.updated ?? 0} updated)`
        );
      } else {
        toast.info("GitHub items are already up to date.");
      }
    } finally {
      setSyncingGh(false);
    }
  };

  const boardTitle = access?.boardTitle || board?.title || props.title;
  const boardDescription =
    access?.boardDescription ?? board?.description ?? "";
  const visibility = (access?.visibility || board?.visibility || "public") as
    | "public"
    | "private"
    | "unlisted";
  const ownerUsername = access?.ownerUsername || null;

  const handleOpenBoardMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    const options: Array<{ id: string; label: string; value: string }> = [];

    if (canManage) {
      options.push({
        id: "edit",
        label: "Edit board details",
        value: "edit",
      });
    }
    if (canEdit && resolvedTopicId) {
      options.push({
        id: "edit-topic",
        label: "Edit topic details",
        value: "edit-topic",
      });
    }
    if (canManage) {
      options.push({
        id: "invite",
        label: "Invite & manage people",
        value: "invite",
      });
      options.push({
        id: "github",
        label: githubLink
          ? `GitHub (${githubLink.repoName})`
          : "Connect GitHub Repo",
        value: "github",
      });
    } else if (canEdit) {
      options.push({
        id: "invite",
        label: "View board people",
        value: "invite",
      });
    }

    options.push({
      id: "copy-link",
      label: "Copy board link",
      value: "copy-link",
    });

    if (ownerUsername) {
      options.push({
        id: "public-profile",
        label: `View /u/${ownerUsername}`,
        value: "public-profile",
      });
    }

    if (canManage) {
      options.push({
        id: "delete",
        label: "Delete board",
        value: "delete",
      });
    }

    openSelect({
      trigger: e.currentTarget,
      options,
      onSelect: async (action) => {
        if (action === "edit") {
          setShowEditModal(true);
        } else if (action === "edit-topic") {
          setShowEditTopicModal(true);
        } else if (action === "invite") {
          setShowInviteModal(true);
        } else if (action === "github") {
          setShowGitHubModal(true);
        } else if (action === "copy-link") {
          try {
            await navigator.clipboard.writeText(window.location.href);
            toast.success("Board link copied");
          } catch {
            toast.error("Could not copy link");
          }
        } else if (action === "public-profile" && ownerUsername) {
          router.push(`/u/${encodeURIComponent(ownerUsername)}`);
        } else if (action === "delete") {
          openModal(
            "Delete Board",
            `Are you sure you want to permanently delete <strong>${boardTitle}</strong> and all its columns &amp; tasks?`,
            async () => {
              const res = await fetch(`/api/kanban/${props.boardId}`, {
                method: "DELETE",
                credentials: "include",
              });
              if (res.ok) {
                toast.success("Board deleted");
                router.push("/");
              } else {
                toast.error("Could not delete board");
              }
            }
          );
        }
      },
    });
  };

  return (
    <>
      <div className="MuiBox-root css-15ykzse flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between md:gap-4">
        {/* Primary Row: Back + Title + (Mobile: Sign in & 3-dots pinned to top-right) */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <BackButton
            iconOnly
            fallbackHref={backFallback}
            title="Go back"
          />

          <h4 className="MuiTypography-root MuiTypography-h4 css-3aapiu min-w-0 flex-1 truncate text-[1.1rem] sm:text-[1.35rem]">
            {props.title}
          </h4>

          {/* Desktop-inline GitHub pill */}
          {githubLink && (
            <div className="hidden shrink-0 items-center gap-1 rounded-full bg-[#1c252e]/8 px-2.5 py-1 text-xs font-bold text-[#1c252e] md:inline-flex">
              <a
                href={`https://github.com/${githubLink.repoFullName}/issues`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-w-0 items-center gap-1.5 text-inherit no-underline hover:text-[#00a76f]"
              >
                <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#00a76f]" />
                <span className="max-w-[160px] truncate">
                  {githubLink.repoFullName}
                </span>
              </a>
              {githubLink.syncPullRequests && (
                <span
                  title="Pull Requests sync enabled"
                  className="inline-flex items-center gap-0.5 rounded-full bg-[#8e33ff]/15 px-1.5 py-0.5 text-[0.65rem] font-extrabold text-[#5119b7]"
                >
                  <GitPullRequest className="h-2.5 w-2.5" />
                  PRs
                </span>
              )}
              {canEdit && (
                <button
                  type="button"
                  disabled={syncingGh}
                  onClick={() => void handleQuickGitHubSync()}
                  title="Sync GitHub now"
                  className="inline-flex cursor-pointer items-center justify-center rounded-full p-0.5 text-[#00a76f] hover:bg-[#00a76f]/15 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncingGh ? "animate-spin" : ""}`}
                  />
                </button>
              )}
            </div>
          )}

          {access && !canEdit && (
            <span className="hidden shrink-0 items-center gap-1 rounded-full bg-slate-400/15 px-2.5 py-1 text-xs font-bold text-[#454f5b] md:inline-flex">
              <Eye className="h-3 w-3" />
              View Only
            </span>
          )}

          {/* Mobile-only right controls so ⋮ stays anchored top-right */}
          <div className="flex shrink-0 items-center gap-1.5 md:hidden">
            <AppLauncher />
            {!user && (
              <button
                type="button"
                onClick={() => signIn()}
                className="inline-flex h-8.5 cursor-pointer items-center gap-1 rounded-[10px] bg-[#1c252e] px-2.5 text-xs font-bold text-white"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenBoardMenu}
              aria-label="Board options"
              title="Board options"
              className="inline-flex h-8.5 w-8.5 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-slate-400/30 bg-white text-[#1c252e] transition hover:bg-[#f4f6f8]"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Secondary Utility Row on Mobile / Right-side Controls on Desktop */}
        <div className="flex items-center justify-between gap-2 md:justify-end md:gap-3">
          {/* Mobile-only GitHub pill & View Only badge on left */}
          <div className="flex min-w-0 items-center gap-1.5 md:hidden">
            {githubLink && (
              <div className="inline-flex min-w-0 items-center gap-1 rounded-full bg-[#1c252e]/8 px-2.5 py-1 text-[0.72rem] font-bold text-[#1c252e]">
                <a
                  href={`https://github.com/${githubLink.repoFullName}/issues`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-w-0 items-center gap-1.5 text-inherit no-underline"
                >
                  <GitBranch className="h-3 w-3 shrink-0 text-[#00a76f]" />
                  <span className="max-w-[140px] truncate">
                    {githubLink.repoFullName}
                  </span>
                </a>
                {githubLink.syncPullRequests && (
                  <span className="inline-flex items-center rounded-full bg-[#8e33ff]/15 px-1.5 py-0.5 text-[0.62rem] font-extrabold text-[#5119b7]">
                    PR
                  </span>
                )}
                {canEdit && (
                  <button
                    type="button"
                    disabled={syncingGh}
                    onClick={() => void handleQuickGitHubSync()}
                    title="Sync GitHub now"
                    className="inline-flex cursor-pointer items-center p-0.5 text-[#00a76f]"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${syncingGh ? "animate-spin" : ""}`}
                    />
                  </button>
                )}
              </div>
            )}

            {access && !canEdit && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-400/15 px-2 py-1 text-[0.7rem] font-bold text-[#454f5b]">
                <Eye className="h-3 w-3" />
                View Only
              </span>
            )}
          </div>

          {/* Right Controls: Sign in (desktop) + Fixed column toggle + 3-dots (desktop) */}
          <div className="ml-auto flex shrink-0 items-center gap-2.5">
            {!user && (
              <button
                type="button"
                onClick={() => signIn()}
                className="hidden cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#1c252e] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#00a76f] md:inline-flex"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </button>
            )}

            <label
              className="MuiFormControlLabel-root MuiFormControlLabel-labelPlacementStart css-wp78ak"
              style={{ flexShrink: 0, margin: 0 }}
            >
              <span className="MuiSwitch-root MuiSwitch-sizeMedium css-1mm6vgl">
                <span
                  className={`${
                    props.fixedColumn
                      ? "MuiButtonBase-root MuiSwitch-switchBase MuiSwitch-colorPrimary Mui-checked PrivateSwitchBase-root css-1gt2von"
                      : "MuiButtonBase-root MuiSwitch-switchBase MuiSwitch-colorPrimary PrivateSwitchBase-root css-1gt2von"
                  }`}
                >
                  <input
                    id="fixed-column-switch"
                    className="PrivateSwitchBase-input MuiSwitch-input css-j8yymo"
                    type="checkbox"
                    checked={props.fixedColumn}
                    onChange={() => props.setFixedColumn(!props.fixedColumn)}
                  />
                  <span className="MuiSwitch-thumb css-1ttu26l"></span>
                  <span className="MuiTouchRipple-root css-4mb1j7"></span>
                </span>
                <span className="MuiSwitch-track css-1rktpvj"></span>
              </span>
              <span className="MuiTypography-root MuiTypography-body1 MuiFormControlLabel-label css-1o5e1s4 text-xs sm:text-sm">
                Fixed column
              </span>
            </label>

            <AppLauncher className="hidden md:inline-flex" />

            <button
              type="button"
              onClick={handleOpenBoardMenu}
              aria-label="Board options"
              title="Board options"
              className="hidden h-8.5 w-8.5 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-slate-400/30 bg-white text-[#1c252e] transition hover:bg-[#f4f6f8] md:inline-flex"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {resolvedTopicId && currentTopic && (
        <EditTopicDetailsModal
          open={showEditTopicModal}
          boardId={props.boardId}
          topicId={resolvedTopicId}
          initialName={currentTopic.name}
          initialDescription={currentTopic.description || ""}
          initialStatus={currentTopic.status === "closed" ? "closed" : "open"}
          onClose={() => setShowEditTopicModal(false)}
          onSaved={(updated) => {
            dispatch(kanbanActions.updateTopicMetaSuccess(updated));
            emitKanbanMutation("board:update", resolvedTopicId);
          }}
        />
      )}

      <EditBoardDetailsModal
        open={showEditModal}
        boardId={props.boardId}
        initialTitle={boardTitle}
        initialDescription={boardDescription}
        initialVisibility={visibility}
        onClose={() => setShowEditModal(false)}
        onSaved={(updated) => {
          dispatch(kanbanActions.updateBoardMetaSuccess(updated));
        }}
      />

      <InviteBoardMembersModal
        open={showInviteModal}
        boardId={props.boardId}
        boardTitle={boardTitle}
        onClose={() => setShowInviteModal(false)}
      />

      {resolvedTopicId && (
        <GitHubIntegrationModal
          open={showGitHubModal}
          boardId={props.boardId}
          topicId={resolvedTopicId}
          columns={currentTopic?.columns || []}
          currentLink={githubLink}
          onClose={() => setShowGitHubModal(false)}
          onSynced={(nextLink) => {
            dispatch(kanbanActions.setGitHubLink(nextLink));
            dispatch(setTopic(props.boardId, resolvedTopicId));
            emitKanbanMutation("github:sync", resolvedTopicId);
          }}
        />
      )}
    </>
  );
}
