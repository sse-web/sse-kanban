import type { ReadonlyURLSearchParams } from "next/navigation";

export const getCallbackURL = (
  queryParams: ReadonlyURLSearchParams
): string => {
  const callbackUrl =
    queryParams.get("callbackUrl") || queryParams.get("returnTo");
  if (callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")) {
    return callbackUrl;
  }
  return "/";
};
