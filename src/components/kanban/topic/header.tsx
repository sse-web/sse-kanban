import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Eye,
  GitBranch,
  LogIn,
  MoreVertical,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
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
  const { access, board, currentTopic, githubLink } = useSelector((state) => state.kanban);

  const [showEditModal, setShowEditModal] = useState(false);
  const [showEditTopicModal, setShowEditTopicModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showGitHubModal, setShowGitHubModal] = useState(false);
  const [syncingGh, setSyncingGh] = useState(false);

  const canEdit = Boolean(access?.canEdit);
  const resolvedTopicId = props.topicId || currentTopic?.id || "";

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
          `Synced ${data.totalIssues ?? 0} GitHub issues (${data.created ?? 0} new, ${data.updated ?? 0} updated)`
        );
      } else {
        toast.info("GitHub issues are already up to date.");
      }
    } finally {
      setSyncingGh(false);
    }
  };
  const canManage = Boolean(access?.canManage);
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
      <div
        className="MuiBox-root css-15ykzse"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            minWidth: 0,
            flex: "1 1 auto",
          }}
        >
          <Link
            href="/"
            title="Back to Boards"
            aria-label="Back to Boards"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "34px",
              height: "34px",
              borderRadius: "10px",
              border: "1px solid rgba(145, 158, 171, 0.28)",
              background: "var(--palette-background-paper, #ffffff)",
              color: "var(--palette-text-primary, #1c252e)",
              flexShrink: 0,
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={16} />
          </Link>
          <h4
            className="MuiTypography-root MuiTypography-h4 css-3aapiu"
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {props.title}
          </h4>

          {githubLink && (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "3px 8px",
                borderRadius: "999px",
                background: "rgba(28, 37, 46, 0.08)",
                color: "#1c252e",
                fontSize: "0.72rem",
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              <GitBranch size={12} />
              <a
                href={`https://github.com/${githubLink.repoFullName}/issues`}
                target="_blank"
                rel="noreferrer"
                style={{
                  color: "inherit",
                  textDecoration: "none",
                  maxWidth: "140px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {githubLink.repoFullName}
              </a>
              {canEdit && (
                <button
                  type="button"
                  disabled={syncingGh}
                  onClick={() => void handleQuickGitHubSync()}
                  title="Sync GitHub Issues now"
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#00a76f",
                    cursor: "pointer",
                    display: "inline-flex",
                    padding: "2px",
                  }}
                >
                  <RefreshCw
                    size={12}
                    className={syncingGh ? "animate-spin" : ""}
                  />
                </button>
              )}
            </div>
          )}

          {access && !canEdit && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "3px 9px",
                borderRadius: "999px",
                background: "rgba(145, 158, 171, 0.16)",
                color: "#454f5b",
                fontSize: "0.72rem",
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              <Eye size={12} />
              View Only
            </span>
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            flexShrink: 0,
          }}
        >
          {!user && (
            <button
              type="button"
              onClick={() => signIn()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 12px",
                borderRadius: "10px",
                border: "none",
                background: "#1c252e",
                color: "#ffffff",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <LogIn size={13} />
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
            <span className="MuiTypography-root MuiTypography-body1 MuiFormControlLabel-label css-1o5e1s4">
              Fixed column
            </span>
          </label>

          {/* Three-Dots Board Actions Menu */}
          <button
            type="button"
            onClick={handleOpenBoardMenu}
            aria-label="Board options"
            title="Board options"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "34px",
              height: "34px",
              borderRadius: "10px",
              border: "1px solid rgba(145, 158, 171, 0.28)",
              background: "var(--palette-background-paper, #ffffff)",
              color: "var(--palette-text-primary, #1c252e)",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <MoreVertical size={16} />
          </button>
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
