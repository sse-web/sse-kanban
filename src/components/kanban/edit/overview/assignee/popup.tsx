import Scrollbar from "@/components/others/scrollbar";
import React from "react";
import Icons from "./icons";
import { useSearchWithSuggestions } from "@/hooks/useSearchWithSuggestions";
import type { OrganizationRole } from "@/lib/auth-types";

export default function AssigneePopup() {
  const { filteredData, ghostText, isSuggestionAvailable, inputProps } =
    useSearchWithSuggestions(data, ["name", "email"], {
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

  return (
    <div
      className="MuiPaper-root MuiPaper-elevation MuiPaper-rounded MuiPaper-elevation24 MuiDialog-paper MuiDialog-paperScrollPaper MuiDialog-paperWidthXs MuiDialog-paperFullWidth css-9jusjt"
      role="dialog"
      aria-labelledby="_r_3n_"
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
        id="_r_3n_"
      >
        Contacts <span>({filteredData.length})</span>
      </h2>

      <div className="MuiBox-root css-1xyf6vd">
        <div className="MuiFormControl-root MuiFormControl-fullWidth MuiTextField-root css-1vbfw84">
          <div className="MuiInputBase-root MuiOutlinedInput-root MuiInputBase-colorPrimary MuiInputBase-fullWidth MuiInputBase-formControl MuiInputBase-adornedStart css-14woefd">
            <div className="MuiInputAdornment-root MuiInputAdornment-positionStart MuiInputAdornment-outlined MuiInputAdornment-sizeMedium css-5b86ad">
              <span className="notranslate" aria-hidden="true">
                ​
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
                    color: "#999", // Faded color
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
                id="_r_4l_"
                placeholder="Search..."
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
                  ​
                </span>
              </legend>
            </fieldset>
          </div>
        </div>
      </div>

      <div className="MuiDialogContent-root css-14n9uno">
        {filteredData.length > 0 ? (
          <Scrollbar className="css-qupq2h">
            <ul className="MuiBox-root css-0">
              {filteredData.map((assignee, index) => (
                <li className="MuiBox-root css-16e1mtx" key={index}>
                  <div className="MuiAvatar-root MuiAvatar-circular css-psasbh">
                    <img
                      className="MuiAvatar-img css-45do71"
                      src={assignee.image}
                    />
                  </div>
                  <div className="MuiListItemText-root MuiListItemText-multiline css-1u2pfww">
                    <span className="MuiTypography-root MuiTypography-body1 MuiListItemText-primary css-10u46l2">
                      {assignee.name}
                    </span>
                    <span className="MuiTypography-root MuiTypography-body2 MuiListItemText-secondary css-undblg">
                      {assignee.email}
                    </span>
                  </div>
                  {assignee.assigned ? (
                    <button
                      className="MuiButtonBase-root MuiButton-root MuiButton-text MuiButton-textPrimary MuiButton-sizeSmall MuiButton-textSizeSmall MuiButton-colorPrimary MuiButton-disableElevation MuiButton-root MuiButton-text MuiButton-textPrimary MuiButton-sizeSmall MuiButton-textSizeSmall MuiButton-colorPrimary MuiButton-disableElevation css-15x51wu"
                      tabIndex={0}
                      type="button"
                    >
                      <span className="MuiButton-icon MuiButton-startIcon MuiButton-iconSizeSmall css-1siv2hp">
                        <Icons.Check />
                      </span>
                      Assigned
                      <span className="MuiTouchRipple-root css-4mb1j7"></span>
                    </button>
                  ) : (
                    <button
                      className="MuiButtonBase-root MuiButton-root MuiButton-text MuiButton-textInherit MuiButton-sizeSmall MuiButton-textSizeSmall MuiButton-colorInherit MuiButton-disableElevation MuiButton-root MuiButton-text MuiButton-textInherit MuiButton-sizeSmall MuiButton-textSizeSmall MuiButton-colorInherit MuiButton-disableElevation css-p6bh2o"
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
              No results found for &nbsp;<strong>"{inputProps.value}"</strong>.
              <br /> Try checking for typos or using complete words.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

interface AssigneeDetails {
  name: string;
  image: string;
  email: string;
  assigned: boolean;
  role: OrganizationRole[];
}

const data: AssigneeDetails[] = [
  {
    name: "Jayvion Simon",
    email: "nannie.abernathy70@yahoo.com",
    image:
      "https://pub-c5e31b5cdafb419fb247a8ac2e78df7a.r2.dev/public/assets/images/mock/avatar/avatar-1.webp",
    assigned: true,
    role: ["admin"],
  },
  {
    image:
      "https://pub-c5e31b5cdafb419fb247a8ac2e78df7a.r2.dev/public/assets/images/mock/avatar/avatar-2.webp",
    email: "ashlynn.ohara62@gmail.com",
    name: "Lucian Obrien",
    assigned: false,
    role: ["member"],
  },
  {
    name: "Deja Brady",
    email: "milo.farrell@hotmail.com",
    image:
      "https://pub-c5e31b5cdafb419fb247a8ac2e78df7a.r2.dev/public/assets/images/mock/avatar/avatar-3.webp",
    assigned: false,
    role: ["owner"],
  },
  {
    name: "Harrison Stein",
    email: "violet.ratke86@yahoo.com",
    image:
      "https://pub-c5e31b5cdafb419fb247a8ac2e78df7a.r2.dev/public/assets/images/mock/avatar/avatar-4.webp",
    assigned: false,
    role: ["member"],
  },
  {
    name: "Reece Chung",
    email: "letha.lubowitz24@yahoo.com",
    image:
      "https://pub-c5e31b5cdafb419fb247a8ac2e78df7a.r2.dev/public/assets/images/mock/avatar/avatar-5.webp",
    assigned: false,
    role: ["member"],
  },
];
