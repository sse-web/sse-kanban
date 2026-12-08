import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface BoardHeaderProps {
  title: string;
  fixedColumn: boolean;
  setFixedColumn: React.Dispatch<React.SetStateAction<boolean>>;
}

export default function BoardHeader(props: BoardHeaderProps) {
  return (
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
      </div>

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
    </div>
  );
}
