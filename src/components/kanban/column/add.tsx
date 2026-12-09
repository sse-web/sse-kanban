import { useClickAnyWhere } from "@/hooks/useClickAnyWhere";
import { useDispatch, useSelector } from "@/store";
import { createColumn } from "@/store/slice/kanban";
import { IKanbanColumn } from "@/types";
import React, { useEffect, useMemo, useRef, useState } from "react";

export default function KanbanColumnAdd({
  columns,
}: {
  columns: IKanbanColumn[];
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const dispatch = useDispatch();
  const { currentTopic } = useSelector((state) => state.kanban);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const existingTitles = useMemo(
    () => columns.map((c) => c.title.trim().toLowerCase()),
    [columns]
  );

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [open]);

  useClickAnyWhere((event) => {
    if (!open) return;

    if (
      wrapperRef.current &&
      wrapperRef.current.contains(event.target as Node)
    ) {
      return;
    }

    cancel();
  });

  const cancel = () => {
    setOpen(false);
    setValue("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      cancel();
      return;
    }

    if (e.key === "Enter") {
      const title = value.trim() || "Untitled";
      const normalized = title.toLowerCase();

      if (existingTitles.includes(normalized)) {
        return;
      }

      if (!currentTopic) return;
      dispatch(createColumn(currentTopic.id, title));
      cancel();
    }
  };

  if (!currentTopic) return null;

  return (
    <li className="MuiBox-root css-uf62wf">
      {!open ? (
        <button
          className="MuiButtonBase-root MuiButton-root MuiButton-outlined MuiButton-outlinedInherit MuiButton-sizeLarge MuiButton-outlinedSizeLarge MuiButton-colorInherit MuiButton-disableElevation MuiButton-fullWidth MuiButton-root MuiButton-outlined MuiButton-outlinedInherit MuiButton-sizeLarge MuiButton-outlinedSizeLarge MuiButton-colorInherit MuiButton-disableElevation MuiButton-fullWidth css-lwry6v"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          type="button"
        >
          <span className="MuiButton-icon MuiButton-startIcon MuiButton-iconSizeLarge css-j2as55">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              xmlnsXlink="http://www.w3.org/1999/xlink"
              aria-hidden="true"
              role="img"
              className="iconify iconify--mingcute minimal__iconify__root css-eadae1"
              id="_r_36_"
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
            >
              <g fill="none">
                <path d="m12.593 23.258l-.011.002l-.071.035l-.02.004l-.014-.004l-.071-.035q-.016-.005-.024.005l-.004.01l-.017.428l.005.02l.01.013l.104.074l.015.004l.012-.004l.104-.074l.012-.016l.004-.017l-.017-.427q-.004-.016-.017-.018m.265-.113l-.013.002l-.185.093l-.01.01l-.003.011l.018.43l.005.012l.008.007l.201.093q.019.005.029-.008l.004-.014l-.034-.614q-.005-.018-.02-.022m-.715.002a.02.02 0 0 0-.027.006l-.006.014l-.034.614q.001.018.017.024l.015-.002l.201-.093l.01-.008l.004-.011l.017-.43l-.003-.012l-.01-.01z"></path>
                <path
                  fill="currentColor"
                  d="M11 20a1 1 0 1 0 2 0v-7h7a1 1 0 1 0 0-2h-7V4a1 1 0 1 0-2 0v7H4a1 1 0 1 0 0 2h7z"
                ></path>
              </g>
            </svg>
          </span>
          Add column
        </button>
      ) : (
        <div
          ref={wrapperRef}
          className="MuiFormControl-root MuiFormControl-fullWidth MuiTextField-root css-kiw3ht"
        >
          <div className="MuiInputBase-root MuiOutlinedInput-root MuiInputBase-fullWidth css-mgnmvi">
            <input
              ref={inputRef}
              placeholder="Untitled"
              className="MuiInputBase-input MuiOutlinedInput-input css-nfz4l6"
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={handleKeyDown}
            />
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

          <div className="MuiFormHelperText-root css-ud6g31">
            Press Enter to create the column.
          </div>
        </div>
      )}
    </li>
  );
}
