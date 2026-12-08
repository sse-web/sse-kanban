import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Eye,
  LogIn,
  MoreVertical,
} from "lucide-react";
import { toast } from "sonner";
import { useGlobalSelect } from "@/components/others/mui/select";
import { useDeleteModal } from "@/context/delete-modal";
import { getUserSession } from "@/context/session";
import { useDispatch, useSelector } from "@/store";
import { actions as kanbanActions } from "@/store/slice/kanban";
import {
  EditBoardDetailsModal,
  InviteBoardMembersModal,
} from "@/components/kanban/others/board-modals";

interface BoardHeaderProps {
  boardId: string;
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
  const { access, board } = useSelector((state) => state.kanban);

  const [showEditModal, setShowEditModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);

  const canEdit = Boolean(access?.canEdit);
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
      options.push({
        id: "invite",
        label: "Invite & manage people",
        value: "invite",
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
        } else if (action === "invite") {
          setShowInviteModal(true);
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
    </>
  );
}
