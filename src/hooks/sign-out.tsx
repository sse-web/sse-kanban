"use client";

import { getUserSession } from "@/context/session";

export function useSignOut() {
  const { signOut } = getUserSession();
  return { signOut };
}
