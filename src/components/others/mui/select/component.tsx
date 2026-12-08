import { SelectProps } from "./types";

export default function MuiSelect({
  menuRef,
  isOpen,
  position,
  options,
  selectedValue,
  handleOptionClick,
  closeSelect,
}: SelectProps) {
  return (
    <div
      ref={menuRef}
      role="presentation"
      aria-hidden={!isOpen}
      className="MuiPopover-root MuiModal-root css-1po7wmv"
    >
      <div
        aria-hidden={isOpen}
        onClick={closeSelect}
        className="MuiBackdrop-root MuiBackdrop-invisible MuiModal-backdrop css-1k1j86a"
        style={{
          opacity: "1",
          transition: "opacity 225ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      ></div>
      <div tabIndex={0} data-testid="sentinelStart"></div>
      <div
        className="MuiPaper-root MuiPaper-elevation MuiPaper-rounded MuiPaper-elevation8 MuiPopover-paper css-1ugqazt"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={
          {
            "--Paper-shadow": "var(--shadows-8)",
            "--Paper-overlay": "var(--overlays-8)",
            opacity: 1,
            transform: "none",
            transition:
              "opacity 285ms cubic-bezier(0.4, 0, 0.2, 1), transform 190ms cubic-bezier(0.4, 0, 0.2, 1)",
            top: "54px",
            // left: `${popoverPosition.left}px`,
            // transformOrigin: "117.225px 0px",
            left: `${position.left - 45}px`,
            transformOrigin: position.transformOrigin,
          } as React.CSSProperties
        }
      >
        <span className="css-bp7ksl"></span>
        <ul
          className="MuiList-root MuiList-padding css-1wduhak"
          role="menu"
          tabIndex={-1}
        >
          {options.map((opt) => {
            const isSelected = selectedValue === opt.id;

            return (
              <li
                key={opt.id}
                className={`MuiButtonBase-root MuiMenuItem-root MuiMenuItem-gutters MuiMenuItem-root MuiMenuItem-gutters ${
                  isSelected ? "Mui-selected" : ""
                } css-pt06ri`}
                tabIndex={isSelected ? 0 : -1}
                role="menuitem"
                onClick={() => handleOptionClick(opt.id)}
              >
                {/* To do */}
                {opt.label}
                <span className="MuiTouchRipple-root css-4mb1j7"></span>
              </li>
            );
          })}
        </ul>
      </div>
      <div tabIndex={0} data-testid="sentinelEnd"></div>
    </div>
  );
}
