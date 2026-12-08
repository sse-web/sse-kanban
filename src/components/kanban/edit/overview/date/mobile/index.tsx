import { DateRangePickerProps } from "@/components/others/date-picker";
import { DatePicker } from "./date-picker";

export default function DatePickerMobile(props: DateRangePickerProps) {
  return (
    <div
      className="MuiPaper-root MuiPaper-elevation MuiPaper-rounded MuiPaper-elevation24 MuiDialog-paper MuiDialog-paperScrollPaper MuiDialog-paperWidthXs MuiDialog-paperFullWidth css-qmlz7y"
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
        className="MuiTypography-root MuiTypography-h6 MuiDialogTitle-root css-m7rrb6"
        id="_r_3n_"
      >
        Choose due date
      </h2>
      <div className="MuiDialogContent-root css-fgcthu">
        <DatePicker
          label="Start Date"
          value={props.startDate}
          setDate={props.setStartDate}
          onChange={props.onChangeStartDate}
        />

        <DatePicker
          label="Last Date"
          value={props.endDate}
          setDate={props.setEndDate}
          onChange={props.onChangeEndDate}
        />

        {props.isError && (
          <div className="MuiFormHelperText-root Mui-error css-1pmnzff">
            End date must be later than start date
          </div>
        )}
      </div>
      <div className="MuiDialogActions-root css-128suac">
        <button
          className="MuiButtonBase-root MuiButton-root MuiButton-outlined MuiButton-outlinedInherit MuiButton-sizeMedium MuiButton-outlinedSizeMedium MuiButton-colorInherit MuiButton-disableElevation MuiButton-root MuiButton-outlined MuiButton-outlinedInherit MuiButton-sizeMedium MuiButton-outlinedSizeMedium MuiButton-colorInherit MuiButton-disableElevation css-9o6pgk"
          tabIndex={0}
          type="button"
          onClick={() => props.onClose()}
        >
          Cancel
        </button>
        <button
          className={`MuiButtonBase-root MuiButton-root MuiButton-contained MuiButton-containedInherit MuiButton-sizeMedium MuiButton-containedSizeMedium MuiButton-colorInherit MuiButton-disableElevation MuiButton-root MuiButton-contained MuiButton-containedInherit MuiButton-sizeMedium MuiButton-containedSizeMedium MuiButton-colorInherit MuiButton-disableElevation css-179uav4 ${
            props.isError ? "Mui-disabled" : ""
          }`}
          onClick={() => props.onClose()}
          tabIndex={0}
          type="button"
        >
          Apply
        </button>
      </div>
    </div>
  );
}
