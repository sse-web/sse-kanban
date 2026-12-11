import { NextRequest, NextResponse } from "next/server";
import { createSocketAuthToken, getServerSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session) {
    return NextResponse.json(
      { user: null, session: null, socketToken: null },
      { status: 200, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  return NextResponse.json(
    {
      user: session.user,
      session: session.session,
      socketToken: createSocketAuthToken(session.user),
    },
    { status: 200, headers: { "Cache-Control": "private, no-store" } }
  );
}
