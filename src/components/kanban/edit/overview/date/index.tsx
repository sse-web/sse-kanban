import { DateRangePickerProps } from "@/components/others/date-picker";
import DatePickerMobile from "./mobile";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import DatePickerLG from "./big-screen";

export default function DatePickerComponents(props: DateRangePickerProps) {
  const matches = useMediaQuery("(min-width: 900px)");
  if (!matches) return <DatePickerMobile {...props} />;
  return <DatePickerLG {...props} />;
}