import { NextResponse } from "next/server";

// Public and unlisted boards do not require login.
// Private boards and all write mutations enforce SSE Accounts SSO per-board inside API routes.
export async function proxy() {
  return NextResponse.next();
}

export const config = {
  matcher: ["/kanban/:path*"],
};
