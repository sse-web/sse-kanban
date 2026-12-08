import { NextRequest } from "next/server";
import { getServerSession } from "./auth";

export async function getSession(req: NextRequest) {
  const session = await getServerSession(req);
  return session?.user?.id ? session.user : null;
}
