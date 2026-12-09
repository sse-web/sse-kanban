import crypto from "crypto";
import { db } from "./db";
import { getAppOrigin } from "./auth";

export const GITHUB_STATE_COOKIE_NAME = "sse_kanban_gh_state";
const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_API_VERSION = "2022-11-28";

interface CachedInstallToken {
  token: string;
  expiresAt: number;
}

const installTokenCache = new Map<string, CachedInstallToken>();

export interface GitHubStatePayload {
  boardId: string;
  topicId: string | null;
  userId: string;
  returnTo: string;
  createdAt: number;
}

export interface GitHubIssueItem {
  id: number;
  number: number;
  title: string;
  body: string | null;
  state: "open" | "closed";
  html_url: string;
  labels: Array<{ name?: string } | string>;
  pull_request?: unknown;
  created_at: string;
  updated_at: string;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  description: string | null;
  open_issues_count: number;
  owner: {
    login: string;
    avatar_url?: string;
  };
}

export function getGitHubAppConfig() {
  const appId = (process.env.GITHUB_APP_ID || "").trim();
  const slug = (process.env.GITHUB_APP_SLUG || "").trim();
  const rawKey = (process.env.GITHUB_APP_PRIVATE_KEY || "").trim();
  const webhookSecret = (process.env.GITHUB_WEBHOOK_SECRET || "").trim();

  let privateKey = rawKey;
  if (privateKey && !privateKey.includes("BEGIN")) {
    try {
      const decoded = Buffer.from(privateKey, "base64").toString("utf8");
      if (decoded.includes("BEGIN")) {
        privateKey = decoded;
      }
    } catch {
      /* keep raw */
    }
  }
  privateKey = privateKey.replace(/\\n/g, "\n").replace(/\n/g, "\n");

  return {
    appId,
    slug,
    privateKey,
    webhookSecret,
    isConfigured: Boolean(appId && slug && privateKey),
    installUrl: slug
      ? `https://github.com/apps/${encodeURIComponent(slug)}/installations/new`
      : "",
  };
}

function getStateSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.GITHUB_WEBHOOK_SECRET ||
    process.env.SSE_CLIENT_SECRET ||
    "sse-kanban-gh-state-dev-secret"
  );
}

export function signGitHubStateCookie(payload: GitHubStatePayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getStateSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function readGitHubStateCookie(
  raw?: string | null
): GitHubStatePayload | null {
  if (!raw) return null;
  const dot = raw.indexOf(".");
  if (dot <= 0) return null;
  const data = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = crypto
    .createHmac("sha256", getStateSecret())
    .update(data)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as GitHubStatePayload;
    if (Date.now() - parsed.createdAt > 15 * 60 * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createGitHubAppJwt(): string {
  const { appId, privateKey } = getGitHubAppConfig();
  if (!appId || !privateKey) {
    throw new Error("GitHub App is not configured (missing GITHUB_APP_ID or GITHUB_APP_PRIVATE_KEY).");
  }

  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: "RS256", typ: "JWT" }),
    "utf8"
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iat: now - 60,
      exp: now + 540, // 9 minutes (GitHub max is 10 minutes)
      iss: appId,
    }),
    "utf8"
  ).toString("base64url");

  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(privateKey).toString("base64url");
  return `${signingInput}.${signature}`;
}

export async function getInstallationAccessToken(
  installationId: string
): Promise<string> {
  const cached = installTokenCache.get(installationId);
  if (cached && Date.now() < cached.expiresAt - 60_000) {
    return cached.token;
  }

  const jwt = createGitHubAppJwt();
  const res = await fetch(
    `${GITHUB_API_BASE}/app/installations/${encodeURIComponent(
      installationId
    )}/access_tokens`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${jwt}`,
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
        "User-Agent": "SSE-Kanban-App",
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `GitHub installation token error (${res.status}): ${errText.slice(0, 160)}`
    );
  }

  const data = (await res.json()) as { token?: string; expires_at?: string };
  if (!data.token) {
    throw new Error("GitHub did not return an installation token.");
  }

  const expiresAt = data.expires_at
    ? new Date(data.expires_at).getTime()
    : Date.now() + 50 * 60 * 1000;

  installTokenCache.set(installationId, { token: data.token, expiresAt });
  return data.token;
}

export async function getGitHubInstallationDetails(installationId: string): Promise<{
  installationId: string;
  accountLogin: string;
  accountAvatar: string | null;
  accountType: string;
}> {
  const jwt = createGitHubAppJwt();
  const res = await fetch(
    `${GITHUB_API_BASE}/app/installations/${encodeURIComponent(installationId)}`,
    {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${jwt}`,
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
        "User-Agent": "SSE-Kanban-App",
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    throw new Error(`Could not verify GitHub installation (${res.status}).`);
  }

  const data = (await res.json()) as {
    id: number;
    account?: { login?: string; avatar_url?: string; type?: string };
  };

  return {
    installationId: String(data.id || installationId),
    accountLogin: data.account?.login || `installation-${installationId}`,
    accountAvatar: data.account?.avatar_url || null,
    accountType: data.account?.type || "User",
  };
}

export async function listInstallationRepositories(
  installationId: string
): Promise<GitHubRepoSummary[]> {
  const token = await getInstallationAccessToken(installationId);
  const res = await fetch(
    `${GITHUB_API_BASE}/installation/repositories?per_page=100`,
    {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
        "User-Agent": "SSE-Kanban-App",
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    throw new Error(`Could not list GitHub repositories (${res.status}).`);
  }

  const data = (await res.json()) as { repositories?: GitHubRepoSummary[] };
  return Array.isArray(data.repositories) ? data.repositories : [];
}

export async function fetchRepositoryIssues(input: {
  installationId: string;
  owner: string;
  repo: string;
  state: "open" | "all";
  since?: string;
}): Promise<GitHubIssueItem[]> {
  const token = await getInstallationAccessToken(input.installationId);
  const sinceParam = input.since ? `&since=${encodeURIComponent(input.since)}` : "";
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(
    input.owner
  )}/${encodeURIComponent(input.repo)}/issues?state=${
    input.state
  }&per_page=100&sort=updated&direction=desc${sinceParam}`;

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
      "User-Agent": "SSE-Kanban-App",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Could not fetch GitHub issues (${res.status}).`);
  }

  const raw = (await res.json()) as GitHubIssueItem[];
  // GitHub's /issues endpoint includes Pull Requests; filter them out so only real issues sync.
  return Array.isArray(raw) ? raw.filter((it) => !it.pull_request) : [];
}

export async function updateGitHubIssue(input: {
  installationId: string;
  owner: string;
  repo: string;
  issueNumber: number;
  title?: string;
  body?: string | null;
  state?: "open" | "closed";
  labels?: string[];
}): Promise<boolean> {
  try {
    const token = await getInstallationAccessToken(input.installationId);
    const payload: Record<string, unknown> = {};
    if (input.title !== undefined) payload.title = input.title;
    if (input.body !== undefined) payload.body = input.body ?? "";
    if (input.state !== undefined) payload.state = input.state;
    if (input.labels !== undefined) payload.labels = input.labels;

    const res = await fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(
        input.owner
      )}/${encodeURIComponent(input.repo)}/issues/${input.issueNumber}`,
      {
        method: "PATCH",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "X-GitHub-Api-Version": GITHUB_API_VERSION,
          "User-Agent": "SSE-Kanban-App",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );
    return res.ok;
  } catch (err) {
    console.error("GitHub two-way issue update failed:", err);
    return false;
  }
}

export function verifyGitHubWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const { webhookSecret } = getGitHubAppConfig();
  if (!webhookSecret || !signatureHeader) return false;
  if (!signatureHeader.startsWith("sha256=")) return false;

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", webhookSecret).update(rawBody, "utf8").digest("hex");

  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractLabels(labels: GitHubIssueItem["labels"]): string[] {
  if (!Array.isArray(labels)) return [];
  return labels
    .map((l) => (typeof l === "string" ? l : l?.name || ""))
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 10);
}

function inferPriorityFromLabels(labels: string[]): "low" | "medium" | "high" {
  const lower = labels.map((l) => l.toLowerCase());
  if (
    lower.some((l) =>
      ["urgent", "critical", "high", "p0", "p1", "bug"].includes(l)
    )
  ) {
    return "high";
  }
  if (lower.some((l) => ["low", "minor", "p3", "good first issue"].includes(l))) {
    return "low";
  }
  return "medium";
}

/**
 * Syncs issues from a linked GitHub repository into a Kanban topic's columns.
 * Idempotent: matches existing tasks by `githubIssueId`, never creates duplicates.
 */
export async function syncGitHubIssuesForTopic(opts: {
  topicId: string;
  force?: boolean;
}): Promise<{
  synced: boolean;
  skipped?: boolean;
  created: number;
  updated: number;
  totalIssues: number;
  repoFullName?: string;
}> {
  const link = await db.githubRepoLink.findUnique({
    where: { topicId: opts.topicId },
  });

  if (!link) {
    return { synced: false, skipped: true, created: 0, updated: 0, totalIssues: 0 };
  }

  // Throttle automatic syncs to once every 60 seconds unless forced
  if (
    !opts.force &&
    link.lastSyncedAt &&
    Date.now() - link.lastSyncedAt.getTime() < 60_000
  ) {
    return {
      synced: false,
      skipped: true,
      created: 0,
      updated: 0,
      totalIssues: link.lastSyncCount,
      repoFullName: link.repoFullName,
    };
  }

  const columns = await db.column.findMany({
    where: { topicId: link.topicId },
    orderBy: { position: "asc" },
    select: { id: true, title: true },
  });

  if (columns.length === 0) {
    return {
      synced: false,
      skipped: true,
      created: 0,
      updated: 0,
      totalIssues: 0,
      repoFullName: link.repoFullName,
    };
  }

  const openColId =
    columns.find((c) => c.id === link.openColumnId)?.id || columns[0].id;
  const doneColId =
    columns.find((c) => c.id === link.doneColumnId)?.id ||
    columns.find((c) => /done|closed|complete/i.test(c.title))?.id ||
    columns[columns.length - 1].id;

  const columnIds = columns.map((c) => c.id);
  const useIncremental = Boolean(!opts.force && link.lastSyncedAt);
  // Look back 2 minutes from lastSyncedAt to avoid clock-skew gaps on incremental syncs
  const sinceIso =
    useIncremental && link.lastSyncedAt
      ? new Date(link.lastSyncedAt.getTime() - 120_000).toISOString()
      : undefined;

  // Run GitHub fetch + existing task lookup + column counts concurrently
  const [issues, existingTasks, openColCount, doneColCount] = await Promise.all([
    fetchRepositoryIssues({
      installationId: link.installationId,
      owner: link.repoOwner,
      repo: link.repoName,
      state: link.includeClosed || useIncremental ? "all" : "open",
      since: sinceIso,
    }),
    db.task.findMany({
      where: {
        columnId: { in: columnIds },
        githubIssueId: { not: null },
      },
      select: {
        id: true,
        columnId: true,
        githubIssueId: true,
        name: true,
        description: true,
        labels: true,
        completed: true,
        githubState: true,
      },
    }),
    db.task.count({ where: { columnId: openColId } }),
    doneColId === openColId
      ? Promise.resolve(0)
      : db.task.count({ where: { columnId: doneColId } }),
  ]);

  const existingByIssueId = new Map(
    existingTasks
      .filter((t) => Boolean(t.githubIssueId))
      .map((t) => [String(t.githubIssueId), t])
  );

  const nextPosByCol = new Map<string, number>([
    [openColId, openColCount],
    [doneColId, doneColId === openColId ? openColCount : doneColCount],
  ]);

  const now = new Date();
  const tomorrow = new Date(now.getTime() + 86_400_000);

  const tasksToCreate: Array<{
    name: string;
    description: string;
    labels: string[];
    priority: "low" | "medium" | "high";
    attachments: string[];
    due: Date[];
    completed: boolean;
    position: number;
    reporterId: string;
    columnId: string;
    githubIssueId: string;
    githubIssueNumber: number;
    githubIssueUrl: string;
    githubState: string;
    githubRepoFullName: string;
  }> = [];

  const tasksToUpdate: Array<{
    id: string;
    data: {
      name: string;
      description: string;
      labels: string[];
      completed: boolean;
      githubState: string;
      githubIssueUrl: string;
      githubIssueNumber: number;
      githubRepoFullName: string;
      columnId: string;
    };
  }> = [];

  for (const issue of issues) {
    const issueIdStr = String(issue.id);
    const labels = extractLabels(issue.labels);
    const isClosed = issue.state === "closed";
    const existing = existingByIssueId.get(issueIdStr);

    if (existing) {
      const stateChanged = existing.githubState !== issue.state;
      const targetColumnId = stateChanged
        ? isClosed
          ? doneColId
          : openColId
        : existing.columnId;

      const needsUpdate =
        existing.name !== issue.title ||
        (existing.description || "") !== (issue.body || "") ||
        existing.completed !== isClosed ||
        existing.githubState !== issue.state ||
        existing.columnId !== targetColumnId ||
        JSON.stringify(existing.labels) !== JSON.stringify(labels);

      if (needsUpdate) {
        tasksToUpdate.push({
          id: existing.id,
          data: {
            name: issue.title,
            description: issue.body || "",
            labels,
            completed: isClosed,
            githubState: issue.state,
            githubIssueUrl: issue.html_url,
            githubIssueNumber: issue.number,
            githubRepoFullName: link.repoFullName,
            columnId: targetColumnId,
          },
        });
      }
    } else {
      // On incremental syncs with includeClosed=false, skip brand-new issues that are already closed
      if (isClosed && !link.includeClosed) continue;
      const targetColumnId = isClosed ? doneColId : openColId;
      const pos = nextPosByCol.get(targetColumnId) ?? 0;
      nextPosByCol.set(targetColumnId, pos + 1);

      tasksToCreate.push({
        name: issue.title,
        description: issue.body || "",
        labels,
        priority: inferPriorityFromLabels(labels),
        attachments: [],
        due: [now, tomorrow],
        completed: isClosed,
        position: pos,
        reporterId: link.connectedById,
        columnId: targetColumnId,
        githubIssueId: issueIdStr,
        githubIssueNumber: issue.number,
        githubIssueUrl: issue.html_url,
        githubState: issue.state,
        githubRepoFullName: link.repoFullName,
      });
    }
  }

  // Batch insert all new issues in a single MongoDB call
  if (tasksToCreate.length > 0) {
    await db.task.createMany({ data: tasksToCreate });
  }

  // Batch update modified issues concurrently in chunks of 10
  for (let i = 0; i < tasksToUpdate.length; i += 10) {
    const chunk = tasksToUpdate.slice(i, i + 10);
    await Promise.all(
      chunk.map((item) =>
        db.task.update({ where: { id: item.id }, data: item.data })
      )
    );
  }

  const created = tasksToCreate.length;
  const updated = tasksToUpdate.length;
  const totalSyncedCount = useIncremental
    ? existingTasks.length + created
    : issues.length;

  await db.githubRepoLink.update({
    where: { id: link.id },
    data: {
      lastSyncedAt: new Date(),
      lastSyncCount: totalSyncedCount,
    },
  });

  return {
    synced: true,
    created,
    updated,
    totalIssues: issues.length,
    repoFullName: link.repoFullName,
  };
}

/**
 * Pushes a single Kanban task change back to GitHub if twoWaySync is enabled.
 */
export async function pushTaskChangeToGitHub(input: {
  taskId: string;
  targetColumnId?: string;
  title?: string;
  description?: string | null;
  labels?: string[];
  completed?: boolean;
}): Promise<void> {
  try {
    const task = await db.task.findUnique({
      where: { id: input.taskId },
      include: {
        column: { select: { id: true, topicId: true } },
      },
    });
    if (!task?.githubIssueNumber || !task.column?.topicId) return;

    const link = await db.githubRepoLink.findUnique({
      where: { topicId: task.column.topicId },
    });
    if (!link || !link.twoWaySync) return;

    let nextState: "open" | "closed" | undefined;
    if (typeof input.completed === "boolean") {
      nextState = input.completed ? "closed" : "open";
    } else if (input.targetColumnId && link.doneColumnId) {
      if (input.targetColumnId === link.doneColumnId && task.githubState !== "closed") {
        nextState = "closed";
      } else if (
        input.targetColumnId !== link.doneColumnId &&
        task.githubState === "closed"
      ) {
        nextState = "open";
      }
    }

    const ok = await updateGitHubIssue({
      installationId: link.installationId,
      owner: link.repoOwner,
      repo: link.repoName,
      issueNumber: task.githubIssueNumber,
      title: input.title,
      body: input.description,
      labels: input.labels,
      state: nextState,
    });

    if (ok && nextState) {
      await db.task.update({
        where: { id: task.id },
        data: {
          githubState: nextState,
          completed: nextState === "closed",
        },
      });
    }
  } catch (err) {
    console.error("pushTaskChangeToGitHub non-fatal error:", err);
  }
}

export function getGitHubCallbackUrl(req?: Request): string {
  return `${getAppOrigin(req)}/api/github/callback`;
}
