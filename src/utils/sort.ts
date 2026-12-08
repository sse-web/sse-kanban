type SortOrder = "asc" | "desc";

export function sort<T>(
  data: T[],
  options: T extends Record<string, any>
    ? { orderBy: keyof T; order?: SortOrder }
    : { order?: SortOrder }
): T[] {
  const order = options.order ?? "asc";
  const multiplier = order === "asc" ? 1 : -1;

  return [...data].sort((a, b) => {
    const valA =
      typeof a === "object" && a !== null && "orderBy" in options
        ? (a as any)[options.orderBy]
        : a;

    const valB =
      typeof b === "object" && b !== null && "orderBy" in options
        ? (b as any)[options.orderBy]
        : b;

    if (typeof valA === "string" && typeof valB === "string") {
      return valA.localeCompare(valB) * multiplier;
    }

    if (typeof valA === "number" && typeof valB === "number") {
      return (valA - valB) * multiplier;
    }

    return String(valA).localeCompare(String(valB)) * multiplier;
  });
}
