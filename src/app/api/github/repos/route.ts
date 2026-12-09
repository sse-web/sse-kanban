import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerSession } from "@/lib/auth";
import {
  getGitHubAppConfig,
  listInstallationRepositories,
} from "@/lib/github-app";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cfg = getGitHubAppConfig();
  if (!cfg.isConfigured) {
    return NextResponse.json(
      {
        configured: false,
        installations: [],
        repositories: [],
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  const installations = await db.githubInstallation.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
  });

  const requestedInstallationId = req.nextUrl.searchParams.get("installationId");
  const targetInstallations = requestedInstallationId
    ? installations.filter((i) => i.installationId === requestedInstallationId)
    : installations;

  const repositories: Array<{
    id: string;
    name: string;
    fullName: string;
    owner: string;
    private: boolean;
    htmlUrl: string;
    description: string | null;
    openIssuesCount: number;
    installationId: string;
    accountLogin: string;
  }> = [];

  const repoLists = await Promise.all(
    targetInstallations.map(async (inst) => {
      try {
        const list = await listInstallationRepositories(inst.installationId);
        return list.map((r) => ({
          id: String(r.id),
          name: r.name,
          fullName: r.full_name,
          owner: r.owner.login,
          private: Boolean(r.private),
          htmlUrl: r.html_url,
          description: r.description || null,
          openIssuesCount: Number(r.open_issues_count || 0),
          installationId: inst.installationId,
          accountLogin: inst.accountLogin,
        }));
      } catch (err) {
        console.error(
          `Could not load repos for installation ${inst.installationId}:`,
          err
        );
        return [];
      }
    })
  );
  for (const list of repoLists) {
    repositories.push(...list);
  }

  return NextResponse.json(
    {
      configured: true,
      appSlug: cfg.slug,
      installations: installations.map((i) => ({
        installationId: i.installationId,
        accountLogin: i.accountLogin,
        accountAvatar: i.accountAvatar,
        accountType: i.accountType,
      })),
      repositories,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
