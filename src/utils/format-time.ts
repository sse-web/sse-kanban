import { format, getTime, formatDistanceToNow } from "date-fns";

type InputValue = Date | string | number | null;

export function fDate(date: InputValue, newFormat?: string) {
  const fm = newFormat || "dd MMM yyyy";
  return date ? format(new Date(date), fm) : "";
}

export function fDateTime(date: InputValue, newFormat?: string) {
  const fm = newFormat || "dd MMM yyyy p";
  return date ? format(new Date(date), fm) : "";
}

export function fTimestamp(date: InputValue) {
  return date ? getTime(new Date(date)) : "";
}

export function fToNow(date: InputValue) {
  return date
    ? formatDistanceToNow(new Date(date), {
        addSuffix: true,
      })
    : "";
}

export function formatDue(due: Date[]): string {
  if (!due || due.length === 0) return "";
  const dates = due.map((d) => new Date(d));
  const start = dates[0];
  const end = dates[dates.length - 1];

  const sameMonth =
    start.getMonth() === end.getMonth() &&
    start.getFullYear() === end.getFullYear();

  const dayFormatter = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
  });

  const fullFormatter = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  if (sameMonth) {
    return `${dayFormatter.format(start)} - ${fullFormatter.format(end)}`;
  }

  return `${fullFormatter.format(start)} - ${fullFormatter.format(end)}`;
}
