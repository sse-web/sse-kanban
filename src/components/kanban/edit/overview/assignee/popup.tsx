import Scrollbar from "@/components/others/scrollbar";
import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import Icons from "./icons";
import { useSearchWithSuggestions } from "@/hooks/useSearchWithSuggestions";
import { useDispatch } from "@/store";
import { toggleTaskAssignee } from "@/store/slice/kanban";
import type { IKanbanTask } from "@/types";

interface DbUserRow {
  id: string;
  name: string;
  email: string;
  image: string | null;
  username: string | null;
  sseRole: string | null;
}

interface AssigneeContactItem {
  id: string;
  name: string;
  email: string;
  image: string | null;
  assigned: boolean;
  role: string[];
}

export default function AssigneePopup({
  taskId,
  assignedList,
}: {
  taskId: string;
  assignedList: IKanbanTask["assignee"];
}) {
  const dispatch = useDispatch();
  const [users, setUsers] = useState<DbUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch("/api/kanban/users", { cache: "no-store", credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && Array.isArray(d?.users)) {
          setUsers(d.users);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const assignedIds = useMemo(
    () => new Set((assignedList || []).map((a) => a.user.id)),
    [assignedList]
  );

  const contacts: AssigneeContactItem[] = useMemo(
    () =>
      users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        image: u.image,
        assigned: assignedIds.has(u.id),
        role: [u.sseRole || "member"],
      })),
    [users, assignedIds]
  );

  const { filteredData, ghostText, isSuggestionAvailable, inputProps } =
    useSearchWithSuggestions(contacts, ["name", "email"], {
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
    if (busyUserId) return;
    setBusyUserId(contact.id);
    try {
      const res = await dispatch(
        toggleTaskAssignee({ taskId, userId: contact.id })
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
        Contacts <span>({filteredData.length})</span>
      </h2>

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
                placeholder="Search contacts..."
                className="MuiInputBase-input MuiOutlinedInput-input MuiInputBase-inputAdornedStart css-1wr7rf5"
                type="text"
                style={{
                  position: "relative",
                  zIndex: 1,
                  backgroundColor: "transparent",
                }}
              />

              {isSuggestionAvailable && (
                <div
                  style={{
                    position: "absolute",
                    right: 0,
                    top: "50%",
                    transform: "translateY(-50%)",
                    zIndex: 2,
                    pointerEvents: "none",
                    backgroundColor: "rgba(145, 158, 171, 0.16)",
                    color: "#637381",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    padding: "2px 6px",
                    borderRadius: "4px",
                    marginRight: "8px",
                  }}
                >
                  Tab
                </div>
              )}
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

      <div className="MuiDialogContent-root css-14n9uno">
        {loading ? (
          <div className="py-10 text-center text-sm text-[#637381]">
            Loading workspace members...
          </div>
        ) : filteredData.length > 0 ? (
          <Scrollbar className="css-qupq2h">
            <ul className="MuiBox-root css-0" style={{ padding: 0, margin: 0 }}>
              {filteredData.map((assignee) => (
                <li
                  className="MuiBox-root css-16e1mtx"
                  key={assignee.id}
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
                      assignee.name.slice(0, 2).toUpperCase()
                    )}
                  </div>

                  {/* Fixed minWidth: 0 + ellipsis so email NEVER overlaps Assign button on mobile */}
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
                      {assignee.email}
                    </span>
                  </div>

                  {assignee.assigned ? (
                    <button
                      disabled={busyUserId === assignee.id}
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
                      disabled={busyUserId === assignee.id}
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
              Not found
            </h6>
            <p className="MuiTypography-root MuiTypography-body2 css-1xg7yei">
              No results found for &nbsp;
              <strong>&ldquo;{inputProps.value}&rdquo;</strong>.
              <br /> Try checking for typos or using complete words.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
