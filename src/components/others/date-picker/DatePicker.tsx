import { DayPicker } from "react-day-picker";
import { type DatePickerProps } from "./types";

function DatePicker({ value, onSetDate }: DatePickerProps) {
  return (
    <DayPicker
      navLayout="around"
      mode="single"
      selected={value}
      endMonth={new Date(2099, 11, 1)}
      startMonth={new Date(1900, 11, 1)}
      captionLayout="dropdown-years"
      onDayClick={onSetDate}
    />
  );
}

export default DatePicker;
