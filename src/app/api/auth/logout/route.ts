import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, getAppOrigin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "private, no-store" } }
  );
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}

export async function GET(req: NextRequest) {
  const res = NextResponse.redirect(new URL("/", getAppOrigin(req)));
  res.headers.set("Cache-Control", "private, no-store");
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
