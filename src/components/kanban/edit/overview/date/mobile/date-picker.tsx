import { getDaysInMonth } from "date-fns";
import React, { useEffect, useState } from "react";
import DayPicker from "@/components/others/date-picker/DatePicker";
import { fDate } from "@/utils/format-time";
import Modal from "@/components/others/modal";

export const DatePicker = ({
  label,
  value,
  onChange,
  setDate: onSetDate,
}: {
  label: string;
  value: Date | string | null;
  onChange: (newValue: Date | null) => void;
  setDate: React.Dispatch<React.SetStateAction<Date | null>>;
}) => {
  const [date, setDate] = useState<Date>(
    value instanceof Date ? value : value ? new Date(value) : new Date(),
  );

  const [calender, setCalender] = useState(false);

  useEffect(() => {
    if (!value) return;
    const next = value instanceof Date ? value : new Date(value);
    setDate(next);
  }, [value]);

  const daysInMonth = getDaysInMonth(date);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const year = date.getFullYear();

  const updateDate = (newDate: Date) => {
    setDate(newDate);
    onChange?.(newDate);
  };

  const changeMonth = (delta: number) => {
    const nextMonth = date.getMonth() + delta;
    const next = new Date(date);
    next.setMonth(nextMonth);

    const maxDay = getDaysInMonth(next);
    if (next.getDate() > maxDay) {
      next.setDate(maxDay);
    }

    updateDate(next);
  };

  const changeDay = (delta: number) => {
    const next = new Date(date);
    next.setDate(date.getDate() + delta);
    updateDate(next);
  };

  const changeYear = (delta: number) => {
    const next = new Date(date);
    next.setFullYear(date.getFullYear() + delta);

    const maxDay = getDaysInMonth(next);
    if (next.getDate() > maxDay) {
      next.setDate(maxDay);
    }

    updateDate(next);
  };

  return (
    <>
      <div className="MuiFormControl-root MuiFormControl-fullWidth MuiPickersTextField-root css-s3gh7g">
        <label
          className="MuiFormLabel-root MuiInputLabel-root MuiInputLabel-formControl MuiInputLabel-animated MuiInputLabel-shrink MuiInputLabel-outlined MuiFormLabel-colorPrimary MuiFormLabel-filled MuiInputLabel-root MuiInputLabel-formControl MuiInputLabel-animated MuiInputLabel-shrink MuiInputLabel-outlined css-1qki3ts"
          data-shrink="true"
          htmlFor="_r_62_"
          id="_r_62_-label"
        >
          {label}
        </label>
        <div
          aria-invalid="false"
          role="group"
          aria-labelledby="_r_62_-label"
          className="MuiPickersInputBase-root MuiPickersOutlinedInput-root MuiPickersInputBase-fullWidth MuiPickersInputBase-colorPrimary MuiPickersInputBase-adornedEnd css-sq6j17"
        >
          <div
            contentEditable={false}
            tabIndex={0}
            className="MuiPickersSectionList-root MuiPickersInputBase-sectionsContainer css-13xxp40"
          >
            <span
              data-sectionindex="0"
              className="MuiPickersSectionList-section css-1658xd1"
            >
              <span className="MuiPickersInputBase-sectionBefore css-1wrzzxc"></span>
              <span
                aria-readonly={false}
                aria-valuenow={Number(month)}
                aria-valuemin={1}
                aria-valuemax={12}
                // aria-valuetext={month[date.getMonth()]}
                aria-label="Month"
                aria-disabled={false}
                tabIndex={0}
                contentEditable={true}
                role="spinbutton"
                spellCheck="false"
                autoCapitalize="none"
                suppressContentEditableWarning
                autoCorrect="off"
                inputMode="numeric"
                className="MuiPickersSectionList-sectionContent MuiPickersInputBase-sectionContent css-1ftsc76"
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp") changeMonth(1);
                  if (e.key === "ArrowDown") changeMonth(-1);
                }}
              >
                {month}
              </span>
              <span className="MuiPickersInputBase-sectionAfter css-1wrzzxc">
                /
              </span>
            </span>
            <span
              data-sectionindex="1"
              className="MuiPickersSectionList-section css-1658xd1"
            >
              <span className="MuiPickersInputBase-sectionBefore css-1wrzzxc"></span>
              <span
                aria-readonly="false"
                aria-valuenow={Number(day)}
                aria-valuemin={Number("1")}
                aria-valuemax={Number(daysInMonth)}
                // aria-valuetext="15th"
                aria-label="Day"
                aria-disabled="false"
                tabIndex={-1}
                contentEditable="true"
                role="spinbutton"
                spellCheck="false"
                autoCapitalize="none"
                autoCorrect="off"
                inputMode="numeric"
                suppressContentEditableWarning
                className="MuiPickersSectionList-sectionContent MuiPickersInputBase-sectionContent css-1ftsc76"
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp") changeDay(1);
                  if (e.key === "ArrowDown") changeDay(-1);
                }}
              >
                {day}
              </span>
              <span className="MuiPickersInputBase-sectionAfter css-1wrzzxc">
                /
              </span>
            </span>
            <span
              data-sectionindex="2"
              className="MuiPickersSectionList-section css-1658xd1"
            >
              <span className="MuiPickersInputBase-sectionBefore css-1wrzzxc"></span>
              <span
                aria-readonly={false}
                aria-valuenow={year}
                aria-valuemin={Number("0")}
                aria-valuemax={Number("9999")}
                aria-label="Year"
                aria-disabled={false}
                tabIndex={-1}
                contentEditable="true"
                role="spinbutton"
                spellCheck={false}
                suppressContentEditableWarning
                autoCapitalize="none"
                autoCorrect="off"
                inputMode="numeric"
                className="MuiPickersSectionList-sectionContent MuiPickersInputBase-sectionContent css-1ftsc76"
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp") changeYear(1);
                  if (e.key === "ArrowDown") changeYear(-1);
                }}
              >
                {year}
              </span>
              <span className="MuiPickersInputBase-sectionAfter css-1wrzzxc"></span>
            </span>
          </div>
          <div className="MuiInputAdornment-root MuiInputAdornment-positionEnd MuiInputAdornment-outlined MuiInputAdornment-sizeMedium css-19y70k0">
            <button
              className="MuiButtonBase-root MuiIconButton-root MuiIconButton-edgeEnd MuiIconButton-sizeMedium css-9qvw4v"
              tabIndex={0}
              type="button"
              aria-label="Choose date, selected date is Jan 15, 2026"
              onClick={() => setCalender(true)}
            >
              <svg
                className="MuiSvgIcon-root MuiSvgIcon-fontSizeMedium css-mz9m0q"
                focusable="false"
                aria-hidden="true"
                viewBox="0 0 24 24"
              >
                <path
                  fill="currentColor"
                  d="M6.96 2c.418 0 .756.31.756.692V4.09c.67-.012 1.422-.012 2.268-.012h4.032c.846 0 1.597 0 2.268.012V2.692c0-.382.338-.692.756-.692s.756.31.756.692V4.15c1.45.106 2.403.368 3.103 1.008c.7.641.985 1.513 1.101 2.842v1H2V8c.116-1.329.401-2.2 1.101-2.842c.7-.64 1.652-.902 3.103-1.008V2.692c0-.382.339-.692.756-.692"
                ></path>
                <path
                  fill="currentColor"
                  d="M22 14v-2c0-.839-.013-2.335-.026-3H2.006c-.013.665 0 2.161 0 3v2c0 3.771 0 5.657 1.17 6.828C4.349 22 6.234 22 10.004 22h4c3.77 0 5.654 0 6.826-1.172C22 19.657 22 17.771 22 14"
                  opacity="0.5"
                ></path>
                <path
                  fill="currentColor"
                  d="M18 16.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 0 1 3 0"
                ></path>
              </svg>
            </button>
          </div>
          <fieldset
            aria-hidden="true"
            className="MuiPickersOutlinedInput-notchedOutline css-17u2tlk"
          >
            <legend className="css-kg5swy">
              <span className="css-1sgfm5s">Start date</span>
            </legend>
          </fieldset>
          <input
            className="MuiPickersInputBase-input MuiPickersOutlinedInput-input css-1ftw2zb"
            id="_r_62_"
            aria-hidden="true"
            tabIndex={-1}
            value={`${month}/${day}/${year}`}
            readOnly
          />
        </div>
      </div>

      {calender && (
        <Modal
          open={calender}
          onClose={() => setCalender(false)}
          classNames={{ root: "css-u6dhof" }}
          style={
            {
              "--Paper-shadow": "var(--shadows-24)",
              "--Paper-overlay": "var(--overlays-24)",
            } as React.CSSProperties
          }
        >
          <div
            className="MuiPaper-root MuiPaper-elevation MuiPaper-rounded MuiPaper-elevation24 MuiDialog-paper MuiDialog-paperScrollPaper MuiDialog-paperWidthSm css-1m6imig"
            role="dialog"
            aria-labelledby="_r_6c_"
            aria-modal="true"
            style={
              {
                "--Paper-shadow": "var(--shadows-24)",
                "--Paper-overlay": "var(--overlays-24)",
              } as React.CSSProperties
            }
          >
            <div className="MuiDialogContent-root css-1ohqmo">
              <div className="MuiPickersLayout-root css-16juibx">
                <div className="MuiPickersToolbar-root MuiDatePickerToolbar-root MuiPickersLayout-toolbar css-13n3bo4">
                  <span
                    className="MuiTypography-root MuiTypography-overline MuiPickersToolbar-title css-krtlu"
                    id="_r_6c_"
                  >
                    Select date
                  </span>
                  <div className="MuiPickersToolbar-content css-1r01p5b">
                    <h4
                      className="MuiTypography-root MuiTypography-h4 MuiTypography-alignCenter MuiDatePickerToolbar-title css-ne5cvt"
                      style={
                        {
                          "--Typography-textAlign": "center",
                        } as React.CSSProperties
                      }
                    >
                      {fDate(value, "EEE, MMM dd")}
                    </h4>
                  </div>
                </div>
                <div className="MuiPickersLayout-contentWrapper css-1nc6gt7">
                  <div className="MuiDateCalendar-root css-w6tl5u">
                    <DayPicker value={date} onSetDate={onSetDate} />
                  </div>
                </div>
                <div className="MuiDialogActions-root MuiPickersLayout-actionBar css-1je0a4m">
                  <button
                    className="MuiButtonBase-root MuiButton-root MuiButton-text MuiButton-textInherit MuiButton-sizeMedium MuiButton-textSizeMedium MuiButton-colorInherit MuiButton-disableElevation MuiButton-root MuiButton-text MuiButton-textInherit MuiButton-sizeMedium MuiButton-textSizeMedium MuiButton-colorInherit MuiButton-disableElevation css-17pyexi"
                    tabIndex={0}
                    type="button"
                    onClick={() => setCalender(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="MuiButtonBase-root MuiButton-root MuiButton-text MuiButton-textInherit MuiButton-sizeMedium MuiButton-textSizeMedium MuiButton-colorInherit MuiButton-disableElevation MuiButton-root MuiButton-text MuiButton-textInherit MuiButton-sizeMedium MuiButton-textSizeMedium MuiButton-colorInherit MuiButton-disableElevation css-17pyexi"
                    tabIndex={0}
                    type="button"
                    onClick={() => setCalender(false)}
                  >
                    OK
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};
