"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useMemo } from "react";

interface UseReturnToOptions {
  fallback?: string;
}

export function useReturnTo(options?: UseReturnToOptions) {
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const fallback = options?.fallback ?? "/";

  const returnTo = useMemo(() => {
    const param = searchParams?.get("returnTo");

    if (!param) return fallback;
    if (!param.startsWith("/")) return fallback;
    if (param.startsWith("/auth")) return fallback;

    return param;
  }, [searchParams, fallback]);

  return {
    returnTo,
    fallback,
    currentPath: pathname,
  };
}
