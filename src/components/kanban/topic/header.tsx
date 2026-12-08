import React from "react";

interface BoardHeaderProps {
  title: string;
  fixedColumn: boolean;
  setFixedColumn: React.Dispatch<React.SetStateAction<boolean>>;
}

export default function BoardHeader(props: BoardHeaderProps) {
  return (
    <div className="MuiBox-root css-15ykzse">
      <h4 className="MuiTypography-root MuiTypography-h4 css-3aapiu">
        {props.title}
      </h4>

      <label className="MuiFormControlLabel-root MuiFormControlLabel-labelPlacementStart css-wp78ak">
        <span className="MuiSwitch-root MuiSwitch-sizeMedium css-1mm6vgl">
          <span
            className={`${
              props.fixedColumn
                ? "MuiButtonBase-root MuiSwitch-switchBase MuiSwitch-colorPrimary Mui-checked PrivateSwitchBase-root MuiSwitch-switchBase MuiSwitch-colorPrimary Mui-checked Mui-checked css-1gt2von"
                : "MuiButtonBase-root MuiSwitch-switchBase MuiSwitch-colorPrimary PrivateSwitchBase-root MuiSwitch-switchBase MuiSwitch-colorPrimary css-1gt2von"
            }`}
          >
            <input
              id="fixed-column-switch"
              className="PrivateSwitchBase-input MuiSwitch-input css-j8yymo"
              type="checkbox"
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
