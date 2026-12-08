import { useClickAnyWhere } from "@/hooks/useClickAnyWhere";
import React, { useRef } from "react";

interface MenuProps {
  distance: { top: string; left: string };
  onClose: () => void;
  onRename: () => void;
  onClear: () => void;
  onDelete: () => void;
}

export default function KanbanColumnMenu({
  distance,
  onClear,
  onClose,
  onDelete,
  onRename,
}: MenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useClickAnyWhere((event) => {
    if (menuRef.current && menuRef.current.contains(event.target as Node)) {
      return;
    }

    onClose();
  });

  return (
    <div
      className="MuiPopover-root MuiModal-root css-1po7wmv"
      role="presentation"
      aria-hidden="false"
    >
      <div
        className="MuiBackdrop-root MuiBackdrop-invisible MuiModal-backdrop css-1k1j86a"
        style={{
          opacity: 1,
          transition: "opacity 225ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      ></div>
      <div tabIndex={0} data-testid="sentinelStart"></div>
      <div
        ref={menuRef}
        className="MuiPaper-root MuiPaper-elevation MuiPaper-rounded MuiPaper-elevation8 MuiPopover-paper css-1ugqazt"
        tabIndex={-1}
        style={
          {
            "--Paper-shadow": "var(--shadows-8)",
            "--Paper-overlay": "var(--overlays-8)",
            opacity: 1,
            transform: "none",
            transition:
              "opacity 248ms cubic-bezier(0.4, 0, 0.2, 1), transform 165ms cubic-bezier(0.4, 0, 0.2, 1)",
            top: distance.top,
            left: distance.left,
            transformOrigin: "148px 0px",
          } as React.CSSProperties
        }
      >
        <span className="css-1fwzkw7"></span>
        <ul
          className="MuiList-root MuiList-padding css-1wduhak"
          role="menu"
          tabIndex={-1}
        >
          <li
            className="MuiButtonBase-root MuiMenuItem-root MuiMenuItem-gutters MuiMenuItem-root MuiMenuItem-gutters css-pt06ri"
            tabIndex={0}
            role="menuitem"
            onClick={onRename}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              xmlnsXlink="http://www.w3.org/1999/xlink"
              aria-hidden="true"
              role="img"
              className="iconify iconify--solar minimal__iconify__root css-eadae1"
              id="_r_37_"
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
            >
              <path
                fill="currentColor"
                d="m11.4 18.161l7.396-7.396a10.3 10.3 0 0 1-3.326-2.234a10.3 10.3 0 0 1-2.235-3.327L5.839 12.6c-.577.577-.866.866-1.114 1.184a6.6 6.6 0 0 0-.749 1.211c-.173.364-.302.752-.56 1.526l-1.362 4.083a1.06 1.06 0 0 0 1.342 1.342l4.083-1.362c.775-.258 1.162-.387 1.526-.56q.647-.308 1.211-.749c.318-.248.607-.537 1.184-1.114m9.448-9.448a3.932 3.932 0 0 0-5.561-5.561l-.887.887l.038.111a8.75 8.75 0 0 0 2.092 3.32a8.75 8.75 0 0 0 3.431 2.13z"
              ></path>
            </svg>
            Rename
          </li>

          <li
            className="MuiButtonBase-root MuiMenuItem-root MuiMenuItem-gutters MuiMenuItem-root MuiMenuItem-gutters css-pt06ri"
            tabIndex={-1}
            role="menuitem"
            onClick={onClear}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              xmlnsXlink="http://www.w3.org/1999/xlink"
              aria-hidden="true"
              role="img"
              className="iconify iconify--solar minimal__iconify__root css-eadae1"
              id="_r_38_"
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
            >
              <path
                fill="currentColor"
                d="M11.41 5.505C13.08 3.835 13.915 3 14.952 3c1.038 0 1.873.835 3.543 2.505S21 8.01 21 9.048c0 1.037-.835 1.872-2.505 3.542l-4.193 4.194l-7.086-7.086z"
              ></path>
              <path
                fill="currentColor"
                d="m6.156 10.759l7.085 7.085l-.65.65c-.378.379-.713.714-1.018 1.006H21a.75.75 0 0 1 0 1.5H9c-1.016-.025-1.85-.86-3.495-2.505C3.835 16.825 3 15.99 3 14.952c0-1.037.835-1.872 2.505-3.542z"
              ></path>
            </svg>
            Clear
          </li>

          <li
            className="MuiButtonBase-root MuiMenuItem-root MuiMenuItem-gutters MuiMenuItem-root MuiMenuItem-gutters css-ywfgd6"
            tabIndex={-1}
            role="menuitem"
            onClick={onDelete}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              xmlnsXlink="http://www.w3.org/1999/xlink"
              aria-hidden="true"
              role="img"
              className="iconify iconify--solar minimal__iconify__root css-eadae1"
              id="_r_39_"
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
            >
              <path
                fill="currentColor"
                d="M3 6.386c0-.484.345-.877.771-.877h2.665c.529-.016.996-.399 1.176-.965l.03-.1l.115-.391c.07-.24.131-.45.217-.637c.338-.739.964-1.252 1.687-1.383c.184-.033.378-.033.6-.033h3.478c.223 0 .417 0 .6.033c.723.131 1.35.644 1.687 1.383c.086.187.147.396.218.637l.114.391l.03.1c.18.566.74.95 1.27.965h2.57c.427 0 .772.393.772.877s-.345.877-.771.877H3.77c-.425 0-.77-.393-.77-.877"
              ></path>
              <path
                fill="currentColor"
                fillRule="evenodd"
                d="M11.596 22h.808c2.783 0 4.174 0 5.08-.886c.904-.886.996-2.339 1.181-5.245l.267-4.188c.1-1.577.15-2.366-.303-2.865c-.454-.5-1.22-.5-2.753-.5H8.124c-1.533 0-2.3 0-2.753.5s-.404 1.288-.303 2.865l.267 4.188c.185 2.906.277 4.36 1.182 5.245c.905.886 2.296.886 5.079.886m-1.35-9.811c-.04-.434-.408-.75-.82-.707c-.413.043-.713.43-.672.864l.5 5.263c.04.434.408.75.82.707c.413-.043.713-.43.672-.864zm4.329-.707c.412.043.713.43.671.864l-.5 5.263c-.04.434-.409.75-.82.707c-.413-.043-.713-.43-.672-.864l.5-5.263c.04-.434.409-.75.82-.707"
                clipRule="evenodd"
              ></path>
            </svg>
            Delete
          </li>
        </ul>
      </div>
      <div tabIndex={0} data-testid="sentinelEnd"></div>
    </div>
  );
}
