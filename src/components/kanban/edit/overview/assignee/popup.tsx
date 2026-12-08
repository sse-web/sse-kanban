import Scrollbar from "@/components/others/scrollbar";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import Icons from "./icons";
import { useSearchWithSuggestions } from "@/hooks/useSearchWithSuggestions";
import { useDispatch } from "@/store";
import { toggleTaskAssignee } from "@/store/slice/kanban";
import type { IKanbanTask } from "@/types";
import type { BoardMemberRow } from "@/components/kanban/others/board-modals";

type AssigneeContactItem = {
  memberId: string;
  userId: string | null;
  name: string;
  subtitle: string;
  image: string | null;
  assigned: boolean;
  isPending: boolean;
  role: string[];
};

export default function AssigneePopup({
  boardId,
  taskId,
  assignedList,
}: {
  boardId: string;
  taskId: string;
  assignedList: IKanbanTask["assignee"];
}) {
  const dispatch = useDispatch();
  const [members, setMembers] = useState<BoardMemberRow[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Inline invite form right inside the Assignee popup!
  const [inviteInput, setInviteInput] = useState("");
  const [inviting, setInviting] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!boardId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/kanban/${boardId}/members`, {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const d = await res.json();
        setMembers(Array.isArray(d?.members) ? d.members : []);
        setCanManage(Boolean(d?.canManage));
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const assignedIds = useMemo(
    () => new Set((assignedList || []).map((a) => a.user.id)),
    [assignedList]
  );

  const contacts: AssigneeContactItem[] = useMemo(
    () =>
      members.map((m) => ({
        memberId: m.memberId,
        userId: m.userId,
        name: m.name,
        subtitle: m.username
          ? `@${m.username}`
          : m.email || "Invited collaborator",
        image: m.image,
        assigned: Boolean(m.userId && assignedIds.has(m.userId)),
        isPending: m.isPending,
        role: [m.role],
      })),
    [members, assignedIds]
  );

  const { filteredData, ghostText, isSuggestionAvailable, inputProps } =
    useSearchWithSuggestions(contacts, ["name", "subtitle"], {
      commands: [
        {
          trigger: ":assigned",
          filter: (item) => item.assigned === true,
        },
        {
          trigger: ":unassigned",
          filter: (item) => item.assigned === false,
        },
        {
          trigger: "role",
          scope: "role",
        },
      ],
    });

  const handleToggleAssign = async (contact: AssigneeContactItem) => {
    if (!contact.userId) {
      toast.info(
        `${contact.name} is invited — they can be assigned once they sign in with SSE Accounts.`
      );
      return;
    }
    if (busyUserId) return;
    setBusyUserId(contact.userId);
    try {
      const res = await dispatch(
        toggleTaskAssignee({ taskId, userId: contact.userId })
      );
      if (res) {
        toast.success(
          res.assigned
            ? `Assigned ${contact.name}`
            : `Removed ${contact.name}`
        );
      } else {
        toast.error("Could not update assignee");
      }
    } finally {
      setBusyUserId(null);
    }
  };

  const handleInviteNew = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteInput.trim();
    if (!cleaned || inviting || !boardId) return;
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
        toast.error(data.message || "Could not invite user");
        return;
      }
      setInviteInput("");
      toast.success(`Invited ${data.member?.name || cleaned}`);
      await loadMembers();

      // If invited user already exists in DB, assign them to this task right away!
      if (data.member?.userId) {
        await dispatch(
          toggleTaskAssignee({ taskId, userId: data.member.userId })
        );
      }
    } finally {
      setInviting(false);
    }
  };

  return (
    <div
      className="MuiPaper-root MuiPaper-elevation MuiPaper-rounded MuiPaper-elevation24 MuiDialog-paper MuiDialog-paperScrollPaper MuiDialog-paperWidthXs MuiDialog-paperFullWidth css-9jusjt"
      role="dialog"
      aria-labelledby="contacts-dialog-title"
      aria-modal="true"
      style={
        {
          "--Paper-shadow": "var(--shadows-24)",
          "--Paper-overlay": "var(--overlays-24)",
        } as React.CSSProperties
      }
    >
      <h2
        className="MuiTypography-root MuiTypography-h6 MuiDialogTitle-root css-1hz9ieu"
        id="contacts-dialog-title"
      >
        Board Members <span>({filteredData.length})</span>
      </h2>

      {/* Search Bar */}
      <div className="MuiBox-root css-1xyf6vd">
        <div className="MuiFormControl-root MuiFormControl-fullWidth MuiTextField-root css-1vbfw84">
          <div className="MuiInputBase-root MuiOutlinedInput-root MuiInputBase-colorPrimary MuiInputBase-fullWidth MuiInputBase-formControl MuiInputBase-adornedStart css-14woefd">
            <div className="MuiInputAdornment-root MuiInputAdornment-positionStart MuiInputAdornment-outlined MuiInputAdornment-sizeMedium css-5b86ad">
              <span className="notranslate" aria-hidden="true">
                &#8203;
              </span>
              <Icons.Search />
            </div>

            <div style={{ position: "relative", width: "100%", flex: 1 }}>
              {isSuggestionAvailable && (
                <input
                  readOnly
                  type="text"
                  className="MuiInputBase-input MuiOutlinedInput-input MuiInputBase-inputAdornedStart css-1wr7rf5"
                  value={ghostText}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    color: "#999",
                    opacity: 0.5,
                    zIndex: 0,
                    pointerEvents: "none",
                    backgroundColor: "transparent",
                    userSelect: "none",
                  }}
                />
              )}

              <input
                {...inputProps}
                aria-invalid="false"
                placeholder="Search invited members..."
                className="MuiInputBase-input MuiOutlinedInput-input MuiInputBase-inputAdornedStart css-1wr7rf5"
                type="text"
                style={{
                  position: "relative",
                  zIndex: 1,
                  backgroundColor: "transparent",
                }}
              />
            </div>

            <fieldset
              aria-hidden="true"
              className="MuiOutlinedInput-notchedOutline css-19r99l9"
            >
              <legend className="css-w4cd9x">
                <span className="notranslate" aria-hidden="true">
                  &#8203;
                </span>
              </legend>
            </fieldset>
          </div>
        </div>
      </div>

      {/* Inline Invite New Collaborator / Assignee Box (Owner Only) */}
      {canManage && (
        <form
          onSubmit={handleInviteNew}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "0 24px 12px",
          }}
        >
          <input
            type="text"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value)}
            placeholder="Invite by SSE @username or email..."
            style={{
              flex: 1,
              minWidth: 0,
              padding: "8px 11px",
              borderRadius: "8px",
              border: "1px solid rgba(145, 158, 171, 0.35)",
              fontSize: "0.8rem",
              outline: "none",
              color: "#1c252e",
              background: "#f9fafb",
            }}
          />
          <button
            type="submit"
            disabled={!inviteInput.trim() || inviting}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "8px 12px",
              borderRadius: "8px",
              border: "none",
              background: "#1c252e",
              color: "#ffffff",
              fontSize: "0.76rem",
              fontWeight: 700,
              cursor: "pointer",
              flexShrink: 0,
              opacity: !inviteInput.trim() || inviting ? 0.5 : 1,
            }}
          >
            <UserPlus size={13} />
            {inviting ? "..." : "Invite"}
          </button>
        </form>
      )}

      <div className="MuiDialogContent-root css-14n9uno">
        {loading ? (
          <div className="py-10 text-center text-sm text-[#637381]">
            Loading board members...
          </div>
        ) : filteredData.length > 0 ? (
          <Scrollbar className="css-qupq2h">
            <ul className="MuiBox-root css-0" style={{ padding: 0, margin: 0 }}>
              {filteredData.map((assignee) => (
                <li
                  className="MuiBox-root css-16e1mtx"
                  key={assignee.memberId}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <div
                    className="MuiAvatar-root MuiAvatar-circular css-psasbh"
                    style={{
                      flexShrink: 0,
                      backgroundColor: assignee.image ? undefined : "#1c252e",
                      color: "#ffffff",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                    }}
                  >
                    {assignee.image ? (
                      <img
                        alt={assignee.name}
                        className="MuiAvatar-img css-45do71"
                        src={assignee.image}
                      />
                    ) : (
                      assignee.name.replace(/^@/, "").slice(0, 2).toUpperCase()
                    )}
                  </div>

                  <div
                    className="MuiListItemText-root MuiListItemText-multiline css-1u2pfww"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      overflow: "hidden",
                      marginRight: "4px",
                    }}
                  >
                    <span
                      className="MuiTypography-root MuiTypography-body1 MuiListItemText-primary css-10u46l2"
                      style={{
                        display: "block",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {assignee.name}
                    </span>
                    <span
                      className="MuiTypography-root MuiTypography-body2 MuiListItemText-secondary css-undblg"
                      style={{
                        display: "block",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {assignee.subtitle}
                    </span>
                  </div>

                  {assignee.isPending ? (
                    <span
                      style={{
                        flexShrink: 0,
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        color: "#b76e00",
                        background: "rgba(255, 171, 0, 0.16)",
                        padding: "4px 8px",
                        borderRadius: "8px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Pending
                    </span>
                  ) : assignee.assigned ? (
                    <button
                      disabled={busyUserId === assignee.userId}
                      onClick={() => void handleToggleAssign(assignee)}
                      className="MuiButtonBase-root MuiButton-root MuiButton-text MuiButton-textPrimary MuiButton-sizeSmall MuiButton-textSizeSmall MuiButton-colorPrimary MuiButton-disableElevation css-15x51wu"
                      style={{ flexShrink: 0, whiteSpace: "nowrap" }}
                      tabIndex={0}
                      type="button"
                    >
                      <span className="MuiButton-icon MuiButton-startIcon MuiButton-iconSizeSmall css-1siv2hp">
                        <Icons.Check />
                      </span>
                      Assigned
                    </button>
                  ) : (
                    <button
                      disabled={busyUserId === assignee.userId}
                      onClick={() => void handleToggleAssign(assignee)}
                      className="MuiButtonBase-root MuiButton-root MuiButton-text MuiButton-textInherit MuiButton-sizeSmall MuiButton-textSizeSmall MuiButton-colorInherit MuiButton-disableElevation css-p6bh2o"
                      style={{ flexShrink: 0, whiteSpace: "nowrap" }}
                      tabIndex={0}
                      type="button"
                    >
                      <span className="MuiButton-icon MuiButton-startIcon MuiButton-iconSizeSmall css-1siv2hp">
                        <Icons.Add />
                      </span>
                      Assign
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Scrollbar>
        ) : (
          <div className="MuiBox-root css-w8q2b7">
            <h6 className="MuiTypography-root MuiTypography-h6 css-uthcfe">
              No members found
            </h6>
            <p className="MuiTypography-root MuiTypography-body2 css-1xg7yei">
              Invite people using their SSE username or email above.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
