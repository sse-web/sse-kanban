import React, { useState } from "react";
import { DropdownProps } from "react-day-picker";

export default function CustomYearDropDown(props: DropdownProps) {
  const { options, value, onChange, "aria-label": ariaLabel } = props;
  const [open, setOpen] = useState(false);

  const handleValueChange = (newValue: string) => {
    if (onChange) {
      const syntheticEvent = {
        target: {
          value: newValue,
        },
      } as React.ChangeEvent<HTMLSelectElement>;

      onChange(syntheticEvent);
    }
  };

  return (
    <>
      <span
        className="rdp-caption_label"
        aria-hidden="true"
        onClick={() => setOpen(!open)}
      >
        2098
        <svg className="rdp-chevron" width="18" height="18" viewBox="0 0 24 24">
          <polygon points="6.77 8 12.5 13.57 18.24 8 20 9.72 12.5 17 5 9.72"></polygon>
        </svg>
      </span>

      {open && (
        <div className="MuiPickersFadeTransitionGroup-root MuiDateCalendar-viewTransitionContainer css-1yac7xg">
          <div
            style={
              {
                opacity: "1",
                transition: "opacity 225ms cubic-bezier(0.4, 0, 0.2, 1)",
              } as React.CSSProperties
            }
          >
            <div
              className="MuiYearCalendar-root css-1yhiicq"
              role="radiogroup"
              aria-labelledby="_r_4d_-grid-label"
            >
              {options?.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={
                    value?.toString() === option.value.toString()
                      ? "true"
                      : "false"
                  }
                  tabIndex={
                    value?.toString() === option.value.toString() ? 0 : -1
                  }
                  className={`MuiYearCalendar-button${
                    value?.toString() === option.value.toString()
                      ? " Mui-selected"
                      : ""
                  } css-1qw8l2g`}
                  onClick={() => handleValueChange(option.value.toString())}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
