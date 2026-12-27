import crypto from "crypto";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { getAppOrigin } from "./auth";
import { ensureBoardMemberByGitHubLogins } from "./board-access";
import type { IKanbanLinkedPr } from "@/types";

export const GITHUB_STATE_COOKIE_NAME = "sse_kanban_gh_state";
const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_API_VERSION = "2022-11-28";
const META_BLOCK_START = "<!-- sse-kanban:start -->";
const META_BLOCK_END = "<!-- sse-kanban:end -->";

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
  locked?: boolean;
  active_lock_reason?: string | null;
  labels: Array<{ name?: string; color?: string } | string>;
  milestone?: {
    number: number;
    title: string;
    due_on?: string | null;
  } | null;
  assignees?: Array<{
    login: string;
    avatar_url?: string;
  }>;
  pull_request?: unknown;
  created_at: string;
  updated_at: string;
}

export interface GitHubPullRequestItem {
  id: number;
  number: number;
  title: string;
  body: string | null;
  state: "open" | "closed";
  draft?: boolean;
  merged_at?: string | null;
  html_url: string;
  locked?: boolean;
  active_lock_reason?: string | null;
  labels?: Array<{ name?: string; color?: string } | string>;
  milestone?: {
    number: number;
    title: string;
    due_on?: string | null;
  } | null;
  assignees?: Array<{
    login: string;
    avatar_url?: string;
  }>;
  head?: {
    ref?: string;
  };
  base?: {
    ref?: string;
  };
  created_at: string;
  updated_at: string;
}

export interface GitHubIssueCommentItem {
  id: number;
  issue_url: string;
  body: string;
  user?: {
    login?: string;
    avatar_url?: string;
  } | null;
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

export interface GitHubRepoMetadata {
  labels: Array<{ name: string; color: string; description: string | null }>;
  milestones: Array<{
    number: number;
    title: string;
    dueOn: string | null;
    state: string;
  }>;
  assignees: Array<{ login: string; avatarUrl: string | null }>;
}

export interface ParsedGitHubBody {
  description: string;
  subtasks: Array<{ title: string; completed: boolean }>;
  startDate: string | null;
  endDate: string | null;
  priority: "low" | "medium" | "high" | null;
}

export function buildKanbanTaskUrl(input: {
  boardId: string;
  topicId: string;
  columnId: string;
  taskId: string;
}): string {
  const origin = getAppOrigin();
  return `${origin}/kanban/${encodeURIComponent(
    input.boardId
  )}/${encodeURIComponent(input.topicId)}?column=${encodeURIComponent(
    input.columnId
  )}&task=${encodeURIComponent(input.taskId)}`;
}

export function parseGitHubRepoUrl(
  input: string
): { owner: string; repo: string; fullName: string } | null {
  const trimmed = (input || "").trim();
  if (!trimmed) return null;

  const cleaned = trimmed
    .replace(/^git@github\.com:/i, "")
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/^github\.com\//i, "")
    .replace(/^\/+|\/+$/g, "");

  const parts = cleaned.split("/").filter(Boolean);
  if (parts.length < 2) return null;

  const owner = parts[0].trim();
  const repo = parts[1].trim().replace(/\.git$/i, "");

  if (
    !/^[A-Za-z0-9_.-]{1,100}$/.test(owner) ||
    !/^[A-Za-z0-9_.-]{1,100}$/.test(repo)
  ) {
    return null;
  }

  return { owner, repo, fullName: `${owner}/${repo}` };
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
  privateKey = privateKey.replace(/\\n/g, "\n");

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
    throw new Error(
      "GitHub App is not configured (missing GITHUB_APP_ID or GITHUB_APP_PRIVATE_KEY)."
    );
  }

  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: "RS256", typ: "JWT" }),
    "utf8"
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iat: now - 60,
      exp: now + 540,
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

async function getGitHubAuthHeaders(
  installationId: string
): Promise<Record<string, string>> {
  const base: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": GITHUB_API_VERSION,
    "User-Agent": "SSE-Kanban-App",
  };
  if (installationId && installationId !== "public") {
    const token = await getInstallationAccessToken(installationId);
    base.Authorization = `Bearer ${token}`;
  }
  return base;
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
  const headers = await getGitHubAuthHeaders(installationId);
  const res = await fetch(
    `${GITHUB_API_BASE}/installation/repositories?per_page=100`,
    { method: "GET", headers, cache: "no-store" }
  );

  if (!res.ok) {
    throw new Error(`Could not list GitHub repositories (${res.status}).`);
  }

  const data = (await res.json()) as { repositories?: GitHubRepoSummary[] };
  return Array.isArray(data.repositories) ? data.repositories : [];
}

export async function resolveGitHubRepoForUser(input: {
  userId: string;
  owner: string;
  repo: string;
  preferredInstallationId?: string | null;
}): Promise<
  | {
      found: true;
      mode: "app" | "public";
      installationId: string;
      repo: GitHubRepoSummary;
    }
  | { found: false; reason: string }
> {
  const cfg = getGitHubAppConfig();
  const installations = cfg.isConfigured
    ? await db.githubInstallation.findMany({
        where: { userId: input.userId },
        orderBy: { updatedAt: "desc" },
      })
    : [];

  const orderedInstalls = input.preferredInstallationId
    ? [
        ...installations.filter(
          (i) => i.installationId === input.preferredInstallationId
        ),
        ...installations.filter(
          (i) => i.installationId !== input.preferredInstallationId
        ),
      ]
    : installations;

  for (const inst of orderedInstalls) {
    try {
      const headers = await getGitHubAuthHeaders(inst.installationId);
      const res = await fetch(
        `${GITHUB_API_BASE}/repos/${encodeURIComponent(
          input.owner
        )}/${encodeURIComponent(input.repo)}`,
        {
          method: "GET",
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        }
      );
      if (res.ok) {
        const repo = (await res.json()) as GitHubRepoSummary;
        return {
          found: true,
          mode: "app",
          installationId: inst.installationId,
          repo,
        };
      }
    } catch {
      /* try next installation */
    }
  }

  try {
    const res = await fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(
        input.owner
      )}/${encodeURIComponent(input.repo)}`,
      {
        method: "GET",
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": GITHUB_API_VERSION,
          "User-Agent": "SSE-Kanban-App",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );
    if (res.ok) {
      const repo = (await res.json()) as GitHubRepoSummary;
      return {
        found: true,
        mode: "public",
        installationId: "public",
        repo,
      };
    }
  } catch {
    /* ignore */
  }

  return {
    found: false,
    reason:
      "Repository not found or is private. Install the SSE Kanban GitHub App on this repository first.",
  };
}

export async function fetchRepositoryIssues(input: {
  installationId: string;
  owner: string;
  repo: string;
  state: "open" | "all";
  since?: string;
}): Promise<GitHubIssueItem[]> {
  const headers = await getGitHubAuthHeaders(input.installationId);
  const sinceParam = input.since
    ? `&since=${encodeURIComponent(input.since)}`
    : "";
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(
    input.owner
  )}/${encodeURIComponent(input.repo)}/issues?state=${
    input.state
  }&per_page=100&sort=updated&direction=desc${sinceParam}`;

  const res = await fetch(url, { method: "GET", headers, cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Could not fetch GitHub issues (${res.status}).`);
  }

  const raw = (await res.json()) as GitHubIssueItem[];
  return Array.isArray(raw) ? raw.filter((it) => !it.pull_request) : [];
}

export async function fetchRepositoryPullRequests(input: {
  installationId: string;
  owner: string;
  repo: string;
  state: "open" | "all";
}): Promise<GitHubPullRequestItem[]> {
  try {
    const headers = await getGitHubAuthHeaders(input.installationId);
    const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(
      input.owner
    )}/${encodeURIComponent(input.repo)}/pulls?state=${
      input.state
    }&per_page=100&sort=updated&direction=desc`;
    const res = await fetch(url, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const raw = (await res.json()) as GitHubPullRequestItem[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function extractReferencedIssueNumbers(
  text?: string | null,
  repoFullName?: string
): number[] {
  if (!text) return [];
  const nums = new Set<number>();
  // Match `#123`, `closes #123`, `fixes #123`, `resolves #123`, or full GitHub issue URLs
  const hashRe = /(?:^|[\s([,/])#(\d{1,7})\b/g;
  let m: RegExpExecArray | null;
  while ((m = hashRe.exec(text)) !== null) {
    const n = Number(m[1]);
    if (Number.isInteger(n) && n > 0) nums.add(n);
  }
  if (repoFullName) {
    const escaped = repoFullName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const urlRe = new RegExp(`github\\.com/${escaped}/issues/(\\d{1,7})`, "gi");
    while ((m = urlRe.exec(text)) !== null) {
      const n = Number(m[1]);
      if (Number.isInteger(n) && n > 0) nums.add(n);
    }
  }
  return Array.from(nums);
}

function toLinkedPrSummary(pr: GitHubPullRequestItem): IKanbanLinkedPr {
  return {
    number: pr.number,
    title: pr.title,
    state: pr.state,
    merged: Boolean(pr.merged_at),
    draft: Boolean(pr.draft),
    htmlUrl: pr.html_url,
    headRef: pr.head?.ref || null,
    baseRef: pr.base?.ref || null,
  };
}

/**
 * Fetches attached/linked PRs for a specific GitHub Issue by combining
 * GitHub's timeline `cross-referenced` events with repository PR body references.
 */
export async function fetchLinkedPullRequestsForIssue(input: {
  installationId: string;
  owner: string;
  repo: string;
  issueNumber: number;
}): Promise<IKanbanLinkedPr[]> {
  const headers = await getGitHubAuthHeaders(input.installationId);
  const byNumber = new Map<number, IKanbanLinkedPr>();
  const repoFullName = `${input.owner}/${input.repo}`;

  const [timelineRes, allPrs] = await Promise.all([
    fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(
        input.owner
      )}/${encodeURIComponent(input.repo)}/issues/${
        input.issueNumber
      }/timeline?per_page=50`,
      {
        method: "GET",
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    ).catch(() => null),
    fetchRepositoryPullRequests({
      installationId: input.installationId,
      owner: input.owner,
      repo: input.repo,
      state: "all",
    }),
  ]);

  const prByNum = new Map<number, GitHubPullRequestItem>(
    allPrs.map((pr) => [pr.number, pr])
  );

  // 1. Check timeline cross-referenced PRs
  if (timelineRes && timelineRes.ok) {
    const events = (await timelineRes.json().catch(() => [])) as any[];
    if (Array.isArray(events)) {
      for (const ev of events) {
        if (ev?.event === "cross-referenced" && ev?.source?.issue?.pull_request) {
          const src = ev.source.issue;
          const prNum = Number(src.number);
          if (!Number.isInteger(prNum)) continue;
          const fullPr = prByNum.get(prNum);
          if (fullPr) {
            byNumber.set(prNum, toLinkedPrSummary(fullPr));
          } else {
            byNumber.set(prNum, {
              number: prNum,
              title: String(src.title || `PR #${prNum}`),
              state: src.state === "closed" ? "closed" : "open",
              merged: Boolean(src.pull_request?.merged_at),
              draft: Boolean(src.draft),
              htmlUrl: String(
                src.html_url || `https://github.com/${repoFullName}/pull/${prNum}`
              ),
              headRef: null,
              baseRef: null,
            });
          }
        }
      }
    }
  }

  // 2. Check PR titles/bodies referencing `#issueNumber`
  for (const pr of allPrs) {
    const refs = extractReferencedIssueNumbers(
      `${pr.title || ""}\n${pr.body || ""}`,
      repoFullName
    );
    if (refs.includes(input.issueNumber) && !byNumber.has(pr.number)) {
      byNumber.set(pr.number, toLinkedPrSummary(pr));
    }
  }

  return Array.from(byNumber.values()).sort((a, b) => b.number - a.number);
}

export async function fetchRepositoryIssueComments(input: {
  installationId: string;
  owner: string;
  repo: string;
  since?: string;
}): Promise<GitHubIssueCommentItem[]> {
  try {
    const headers = await getGitHubAuthHeaders(input.installationId);
    const sinceParam = input.since
      ? `&since=${encodeURIComponent(input.since)}`
      : "";
    const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(
      input.owner
    )}/${encodeURIComponent(
      input.repo
    )}/issues/comments?per_page=100&sort=updated&direction=desc${sinceParam}`;
    const res = await fetch(url, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as GitHubIssueCommentItem[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchRepositoryMetadata(input: {
  installationId: string;
  owner: string;
  repo: string;
}): Promise<GitHubRepoMetadata> {
  const headers = await getGitHubAuthHeaders(input.installationId);
  const base = `${GITHUB_API_BASE}/repos/${encodeURIComponent(
    input.owner
  )}/${encodeURIComponent(input.repo)}`;

  const [labelsRes, milestonesRes, assigneesRes] = await Promise.all([
    fetch(`${base}/labels?per_page=100`, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }).catch(() => null),
    fetch(`${base}/milestones?state=open&per_page=50`, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }).catch(() => null),
    input.installationId !== "public"
      ? fetch(`${base}/assignees?per_page=50`, {
          method: "GET",
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        }).catch(() => null)
      : Promise.resolve(null),
  ]);

  const rawLabels =
    labelsRes && labelsRes.ok ? ((await labelsRes.json()) as any[]) : [];
  const rawMilestones =
    milestonesRes && milestonesRes.ok
      ? ((await milestonesRes.json()) as any[])
      : [];
  const rawAssignees =
    assigneesRes && assigneesRes.ok
      ? ((await assigneesRes.json()) as any[])
      : [];

  return {
    labels: Array.isArray(rawLabels)
      ? rawLabels.map((l) => ({
          name: String(l.name || ""),
          color: String(l.color || "00a76f").replace(/^#/, ""),
          description: l.description ? String(l.description) : null,
        }))
      : [],
    milestones: Array.isArray(rawMilestones)
      ? rawMilestones.map((m) => ({
          number: Number(m.number),
          title: String(m.title || ""),
          dueOn: m.due_on ? String(m.due_on) : null,
          state: String(m.state || "open"),
        }))
      : [],
    assignees: Array.isArray(rawAssignees)
      ? rawAssignees.map((a) => ({
          login: String(a.login || ""),
          avatarUrl: a.avatar_url ? String(a.avatar_url) : null,
        }))
      : [],
  };
}

// ==============================================================================
// RICH MARKDOWN BODY PARSER & COMPOSER (Description + Subtasks + Dates + Priority + Deep Link)
// ==============================================================================
function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function parseGitHubIssueBody(rawBody?: string | null): ParsedGitHubBody {
  const full = (rawBody || "").replace(/\r\n/g, "\n");
  let startDate: string | null = null;
  let endDate: string | null = null;
  let priority: "low" | "medium" | "high" | null = null;

  const metaMatch = full.match(/<!--\s*sse-kanban:meta\s+(\{[\s\S]*?\})\s*-->/);
  if (metaMatch) {
    try {
      const parsed = JSON.parse(metaMatch[1]) as {
        start?: string | null;
        end?: string | null;
        priority?: string | null;
      };
      if (parsed.start && !Number.isNaN(new Date(parsed.start).getTime())) {
        startDate = parsed.start;
      }
      if (parsed.end && !Number.isNaN(new Date(parsed.end).getTime())) {
        endDate = parsed.end;
      }
      if (
        parsed.priority === "low" ||
        parsed.priority === "medium" ||
        parsed.priority === "high"
      ) {
        priority = parsed.priority;
      }
    } catch {
      /* ignore malformed meta */
    }
  }

  const taskLineRegex = /^\s*[-*]\s+\[([ xX])\]\s+(.+?)\s*$/;
  const startIdx = full.indexOf(META_BLOCK_START);
  const endIdx = full.indexOf(META_BLOCK_END);
  const hasManagedBlock = startIdx !== -1 && endIdx !== -1 && endIdx > startIdx;

  const managedBlock = hasManagedBlock
    ? full.slice(startIdx + META_BLOCK_START.length, endIdx)
    : "";
  const rawDescription = hasManagedBlock
    ? (full.slice(0, startIdx) + full.slice(endIdx + META_BLOCK_END.length)).trim()
    : full;

  const subtasks: Array<{ title: string; completed: boolean }> = [];
  const seenTitles = new Set<string>();

  const pushSubtask = (title: string, completed: boolean) => {
    const key = title.toLowerCase();
    if (seenTitles.has(key)) return;
    seenTitles.add(key);
    subtasks.push({ title, completed });
  };

  if (hasManagedBlock) {
    for (const line of managedBlock.split("\n")) {
      const m = line.match(taskLineRegex);
      if (m) pushSubtask(m[2].trim(), m[1].toLowerCase() === "x");
    }
  }

  const descLines: string[] = [];
  for (const line of rawDescription.split("\n")) {
    const m = line.match(taskLineRegex);
    if (m) {
      pushSubtask(m[2].trim(), m[1].toLowerCase() === "x");
    } else {
      descLines.push(line);
    }
  }

  let description = descLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  description = description.replace(/(?:^|\n)#{1,6}\s*Subtasks\s*$/i, "").trim();

  return { description, subtasks, startDate, endDate, priority };
}

export function composeGitHubIssueBody(input: {
  description?: string | null;
  subtasks?: Array<{ title: string; completed: boolean }>;
  due?: Date[];
  priority?: "low" | "medium" | "high";
  kanbanUrl?: string | null;
}): string {
  const cleanDesc = (input.description || "").trim();
  const subtasks = input.subtasks || [];
  const validDates = (input.due || [])
    .map((d) => new Date(d))
    .filter((d) => !Number.isNaN(d.getTime()));

  const startDate = validDates[0] || null;
  const endDate = validDates[1] || validDates[0] || null;

  const sections: string[] = [];
  if (cleanDesc) sections.push(cleanDesc);

  const managedLines: string[] = [META_BLOCK_START];

  if (subtasks.length > 0) {
    managedLines.push("### Subtasks");
    for (const st of subtasks) {
      managedLines.push(`- [${st.completed ? "x" : " "}] ${st.title}`);
    }
    managedLines.push("");
  }

  const metaChips: string[] = [];
  if (startDate) metaChips.push(`**Start:** ${formatShortDate(startDate)}`);
  if (endDate) metaChips.push(`**End:** ${formatShortDate(endDate)}`);
  if (input.priority) {
    const label =
      input.priority.charAt(0).toUpperCase() + input.priority.slice(1);
    metaChips.push(`**Priority:** ${label}`);
  }
  if (input.kanbanUrl) {
    metaChips.push(`[Click here to open in SSE Kanban ↗](${input.kanbanUrl})`);
  }

  if (metaChips.length > 0) {
    managedLines.push("---");
    managedLines.push(`> **SSE Kanban** · ${metaChips.join(" · ")}`);
  }

  const metaJson = JSON.stringify({
    start: startDate ? startDate.toISOString() : null,
    end: endDate ? endDate.toISOString() : null,
    priority: input.priority || "medium",
    kanbanUrl: input.kanbanUrl || null,
  });
  managedLines.push(`<!-- sse-kanban:meta ${metaJson} -->`);
  managedLines.push(META_BLOCK_END);

  sections.push(managedLines.join("\n"));
  return sections.join("\n\n").trim();
}

export async function createGitHubIssue(input: {
  installationId: string;
  owner: string;
  repo: string;
  title: string;
  body?: string;
  labels?: string[];
  milestone?: number | null;
  assignees?: string[];
}): Promise<GitHubIssueItem | null> {
  if (!input.installationId || input.installationId === "public") return null;
  try {
    const headers = await getGitHubAuthHeaders(input.installationId);
    const payload: Record<string, unknown> = {
      title: input.title,
      body: input.body ?? "",
    };
    if (input.labels && input.labels.length > 0) payload.labels = input.labels;
    if (typeof input.milestone === "number") payload.milestone = input.milestone;
    if (input.assignees && input.assignees.length > 0) {
      payload.assignees = input.assignees;
    }

    const res = await fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(
        input.owner
      )}/${encodeURIComponent(input.repo)}/issues`,
      {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    return (await res.json()) as GitHubIssueItem;
  } catch (err) {
    console.error("createGitHubIssue error:", err);
    return null;
  }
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
  milestone?: number | null;
  assignees?: string[];
}): Promise<boolean> {
  if (!input.installationId || input.installationId === "public") return false;
  try {
    const headers = await getGitHubAuthHeaders(input.installationId);
    const payload: Record<string, unknown> = {};
    if (input.title !== undefined) payload.title = input.title;
    if (input.body !== undefined) payload.body = input.body ?? "";
    if (input.state !== undefined) payload.state = input.state;
    if (input.labels !== undefined) payload.labels = input.labels;
    if (input.milestone !== undefined) payload.milestone = input.milestone;
    if (input.assignees !== undefined) payload.assignees = input.assignees;

    const res = await fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(
        input.owner
      )}/${encodeURIComponent(input.repo)}/issues/${input.issueNumber}`,
      {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );
    return res.ok;
  } catch (err) {
    console.error("GitHub two-way issue update failed:", err);
    return false;
  }
}

export async function setGitHubIssueLock(input: {
  installationId: string;
  owner: string;
  repo: string;
  issueNumber: number;
  locked: boolean;
  lockReason?: "off-topic" | "too heated" | "resolved" | "spam" | null;
}): Promise<{ ok: boolean; error?: string }> {
  if (!input.installationId || input.installationId === "public") {
    return { ok: false, error: "GitHub App installation required to lock issues." };
  }
  try {
    const headers = await getGitHubAuthHeaders(input.installationId);
    const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(
      input.owner
    )}/${encodeURIComponent(input.repo)}/issues/${input.issueNumber}/lock`;

    const res = input.locked
      ? await fetch(url, {
          method: "PUT",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(
            input.lockReason ? { lock_reason: input.lockReason } : {}
          ),
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        })
      : await fetch(url, {
          method: "DELETE",
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        ok: false,
        error: `GitHub lock failed (${res.status}): ${text.slice(0, 120)}`,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update issue lock.",
    };
  }
}

export async function mergeGitHubPullRequest(input: {
  installationId: string;
  owner: string;
  repo: string;
  pullNumber: number;
  mergeMethod?: "merge" | "squash" | "rebase";
  commitTitle?: string;
}): Promise<{ ok: boolean; sha?: string; message?: string }> {
  if (!input.installationId || input.installationId === "public") {
    return {
      ok: false,
      message: "GitHub App installation with Pull Requests write permission required.",
    };
  }
  try {
    const headers = await getGitHubAuthHeaders(input.installationId);
    const res = await fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(
        input.owner
      )}/${encodeURIComponent(input.repo)}/pulls/${input.pullNumber}/merge`,
      {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          merge_method: input.mergeMethod || "squash",
          ...(input.commitTitle ? { commit_title: input.commitTitle } : {}),
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }
    );
    const data = (await res.json().catch(() => ({}))) as {
      sha?: string;
      message?: string;
      merged?: boolean;
    };
    if (!res.ok || data.merged === false) {
      return {
        ok: false,
        message: data.message || `GitHub merge failed (${res.status})`,
      };
    }
    return { ok: true, sha: data.sha, message: data.message };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "PR merge failed",
    };
  }
}

export async function updateGitHubPullRequestState(input: {
  installationId: string;
  owner: string;
  repo: string;
  pullNumber: number;
  state: "open" | "closed";
}): Promise<{ ok: boolean; message?: string }> {
  if (!input.installationId || input.installationId === "public") {
    return {
      ok: false,
      message: "GitHub App installation required to update Pull Requests.",
    };
  }
  try {
    const headers = await getGitHubAuthHeaders(input.installationId);
    const res = await fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(
        input.owner
      )}/${encodeURIComponent(input.repo)}/pulls/${input.pullNumber}`,
      {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ state: input.state }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      return {
        ok: false,
        message: data.message || `Failed to update PR (${res.status})`,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to update PR",
    };
  }
}

export async function postCommentToGitHub(input: {
  taskId: string;
  commentId: string;
  message: string;
  messageType: "text" | "image";
  authorName: string;
  authorUsername?: string | null;
}): Promise<void> {
  try {
    const task = await db.task.findUnique({
      where: { id: input.taskId },
      include: { column: { select: { topicId: true } } },
    });
    if (!task?.githubIssueNumber || !task.column?.topicId) return;

    const link = await db.githubRepoLink.findUnique({
      where: { topicId: task.column.topicId },
    });
    if (
      !link ||
      !link.twoWaySync ||
      !link.installationId ||
      link.installationId === "public"
    ) {
      return;
    }

    const authorTag = input.authorUsername
      ? `**${input.authorName}** (\`@${input.authorUsername}\`)`
      : `**${input.authorName}**`;

    const renderedBody =
      input.messageType === "image" && input.message.startsWith("http")
        ? `${authorTag} via SSE Kanban:\n\n![attachment](${input.message})`
        : input.messageType === "image"
          ? `${authorTag} attached an image in SSE Kanban.`
          : `${authorTag} via SSE Kanban:\n\n${input.message}`;

    const headers = await getGitHubAuthHeaders(link.installationId);
    const res = await fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(
        link.repoOwner
      )}/${encodeURIComponent(link.repoName)}/issues/${
        task.githubIssueNumber
      }/comments`,
      {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ body: renderedBody }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );

    if (res.ok) {
      const created = (await res.json()) as { id?: number };
      if (created?.id) {
        await db.comment.update({
          where: { id: input.commentId },
          data: { githubCommentId: String(created.id) },
        });
      }
    }
  } catch (err) {
    console.error("postCommentToGitHub non-fatal error:", err);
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
    crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody, "utf8")
      .digest("hex");

  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractLabels(
  labels?: Array<{ name?: string; color?: string } | string>
): string[] {
  if (!Array.isArray(labels)) return [];
  return labels
    .map((l) => (typeof l === "string" ? l : l?.name || ""))
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 15);
}

function inferPriorityFromLabels(labels: string[]): "low" | "medium" | "high" {
  const lower = labels.map((l) => l.toLowerCase());
  if (
    lower.some((l) =>
      ["urgent", "critical", "high", "priority:high", "p0", "p1", "bug"].includes(
        l
      )
    )
  ) {
    return "high";
  }
  if (
    lower.some((l) =>
      ["low", "priority:low", "minor", "p3", "good first issue"].includes(l)
    )
  ) {
    return "low";
  }
  return "medium";
}

function parseIssueNumberFromUrl(issueUrl: string): number | null {
  const m = issueUrl.match(/\/issues\/(\d+)$/);
  return m ? Number(m[1]) : null;
}

/**
 * Syncs GitHub issues (including lock status & attached PRs), optional Pull Requests,
 * labels, dates/milestones, subtasks, assignees, and comments into a Kanban topic.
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
    return {
      synced: false,
      skipped: true,
      created: 0,
      updated: 0,
      totalIssues: 0,
    };
  }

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
  const prColId =
    columns.find((c) => c.id === link.prColumnId)?.id || openColId;

  const columnIds = columns.map((c) => c.id);
  const useIncremental = Boolean(!opts.force && link.lastSyncedAt);
  const sinceIso =
    useIncremental && link.lastSyncedAt
      ? new Date(link.lastSyncedAt.getTime() - 120_000).toISOString()
      : undefined;

  const [issues, allPrs, repoComments, existingTasks, colCountsRaw] =
    await Promise.all([
      fetchRepositoryIssues({
        installationId: link.installationId,
        owner: link.repoOwner,
        repo: link.repoName,
        state: link.includeClosed || useIncremental ? "all" : "open",
        since: sinceIso,
      }),
      fetchRepositoryPullRequests({
        installationId: link.installationId,
        owner: link.repoOwner,
        repo: link.repoName,
        state: "all",
      }),
      fetchRepositoryIssueComments({
        installationId: link.installationId,
        owner: link.repoOwner,
        repo: link.repoName,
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
          githubIssueNumber: true,
          githubItemType: true,
          name: true,
          description: true,
          labels: true,
          priority: true,
          due: true,
          completed: true,
          githubState: true,
          githubLocked: true,
          githubLockReason: true,
          githubMilestoneNumber: true,
          githubMilestoneTitle: true,
          githubAssignees: true,
          githubPrMerged: true,
          githubPrDraft: true,
          githubPrHeadBranch: true,
          githubPrBaseBranch: true,
          githubLinkedPrs: true,
          subtasks: {
            select: { id: true, title: true, completed: true },
            orderBy: { position: "asc" },
          },
          comments: {
            select: { githubCommentId: true },
          },
        },
      }),
      Promise.all(
        Array.from(new Set([openColId, doneColId, prColId])).map(async (cid) => [
          cid,
          await db.task.count({ where: { columnId: cid } }),
        ] as const)
      ),
    ]);

  // Build map: issueNumber -> attached PRs[]
  const linkedPrsByIssueNumber = new Map<number, IKanbanLinkedPr[]>();
  for (const pr of allPrs) {
    const summary = toLinkedPrSummary(pr);
    const refs = extractReferencedIssueNumbers(
      `${pr.title || ""}\n${pr.body || ""}`,
      link.repoFullName
    );
    for (const issueNum of refs) {
      const list = linkedPrsByIssueNumber.get(issueNum) || [];
      if (!list.some((x) => x.number === summary.number)) {
        list.push(summary);
        linkedPrsByIssueNumber.set(issueNum, list);
      }
    }
  }

  const existingByIssueId = new Map(
    existingTasks
      .filter((t) => Boolean(t.githubIssueId))
      .map((t) => [String(t.githubIssueId), t])
  );

  const nextPosByCol = new Map<string, number>(colCountsRaw);

  let created = 0;
  let updated = 0;

  const taskIdByIssueNumber = new Map<number, string>();
  const existingCommentIdsByTask = new Map<string, Set<string>>();
  for (const t of existingTasks) {
    if (t.githubIssueNumber) {
      taskIdByIssueNumber.set(t.githubIssueNumber, t.id);
    }
    existingCommentIdsByTask.set(
      t.id,
      new Set(
        (t.comments || [])
          .map((c) => c.githubCommentId)
          .filter((id): id is string => Boolean(id))
      )
    );
  }

  const allGhAssigneeLogins = new Set<string>();
  const updateOps: Array<() => Promise<void>> = [];
  const createOps: Array<() => Promise<void>> = [];

  // Helper to reconcile subtasks in-place without regenerating `_id`s
  const reconcileSubtasks = async (
    taskId: string,
    existingList: Array<{ id: string; title: string; completed: boolean }>,
    nextList: Array<{ title: string; completed: boolean }>
  ) => {
    const ops: Promise<unknown>[] = [];
    const commonLen = Math.min(existingList.length, nextList.length);
    for (let idx = 0; idx < commonLen; idx++) {
      const cur = existingList[idx];
      const next = nextList[idx];
      if (cur.title !== next.title || cur.completed !== next.completed) {
        ops.push(
          db.subtask.update({
            where: { id: cur.id },
            data: { title: next.title, completed: next.completed, position: idx },
          })
        );
      }
    }
    if (nextList.length > existingList.length) {
      ops.push(
        db.subtask.createMany({
          data: nextList.slice(existingList.length).map((st, offset) => ({
            taskId,
            title: st.title,
            completed: st.completed,
            position: existingList.length + offset,
          })),
        })
      );
    } else if (existingList.length > nextList.length) {
      const extraIds = existingList.slice(nextList.length).map((s) => s.id);
      ops.push(db.subtask.deleteMany({ where: { id: { in: extraIds } } }));
    }
    if (ops.length > 0) await Promise.all(ops);
  };

  // 1. Sync GitHub Issues
  for (const issue of issues) {
    const issueIdStr = String(issue.id);
    const labels = extractLabels(issue.labels);
    const isClosed = issue.state === "closed";
    const parsedBody = parseGitHubIssueBody(issue.body);
    const priority = parsedBody.priority || inferPriorityFromLabels(labels);
    const milestoneNumber = issue.milestone?.number ?? null;
    const milestoneTitle = issue.milestone?.title ?? null;
    const ghAssignees = Array.isArray(issue.assignees)
      ? issue.assignees.map((a) => a.login).filter(Boolean)
      : [];
    for (const login of ghAssignees) allGhAssigneeLogins.add(login);

    const isLocked = Boolean(issue.locked);
    const lockReason = issue.active_lock_reason || null;
    const linkedPrs = linkedPrsByIssueNumber.get(issue.number) || [];

    const startDateObj = parsedBody.startDate
      ? new Date(parsedBody.startDate)
      : new Date(issue.created_at);
    const endDateObj = parsedBody.endDate
      ? new Date(parsedBody.endDate)
      : issue.milestone?.due_on
        ? new Date(issue.milestone.due_on)
        : new Date(startDateObj.getTime() + 86_400_000);
    const due = [startDateObj, endDateObj];

    const existing = existingByIssueId.get(issueIdStr);

    if (existing) {
      const stateChanged = existing.githubState !== issue.state;
      const targetColumnId = stateChanged
        ? isClosed
          ? doneColId
          : openColId
        : existing.columnId;

      const existingStartIso = existing.due?.[0]
        ? new Date(existing.due[0]).toISOString()
        : null;
      const existingEndIso = existing.due?.[1]
        ? new Date(existing.due[1]).toISOString()
        : null;

      const dueChanged =
        (parsedBody.startDate &&
          existingStartIso !== startDateObj.toISOString()) ||
        ((parsedBody.endDate || issue.milestone?.due_on) &&
          existingEndIso !== endDateObj.toISOString());

      const needsUpdate =
        existing.name !== issue.title ||
        (existing.description || "") !== parsedBody.description ||
        existing.completed !== isClosed ||
        existing.githubState !== issue.state ||
        existing.githubItemType !== "issue" ||
        existing.githubLocked !== isLocked ||
        (existing.githubLockReason || null) !== lockReason ||
        existing.columnId !== targetColumnId ||
        existing.priority !== priority ||
        existing.githubMilestoneNumber !== milestoneNumber ||
        existing.githubMilestoneTitle !== milestoneTitle ||
        dueChanged ||
        JSON.stringify(existing.labels) !== JSON.stringify(labels) ||
        JSON.stringify(existing.githubAssignees || []) !==
          JSON.stringify(ghAssignees) ||
        JSON.stringify(existing.githubLinkedPrs || []) !==
          JSON.stringify(linkedPrs);

      const subtasksChanged =
        parsedBody.subtasks.length > 0 &&
        JSON.stringify(
          existing.subtasks.map((s) => ({
            title: s.title,
            completed: s.completed,
          }))
        ) !== JSON.stringify(parsedBody.subtasks);

      if (needsUpdate || subtasksChanged) {
        updateOps.push(async () => {
          if (needsUpdate) {
            await db.task.update({
              where: { id: existing.id },
              data: {
                name: issue.title,
                description: parsedBody.description,
                labels,
                priority,
                due: dueChanged ? due : existing.due,
                completed: isClosed,
                githubState: issue.state,
                githubItemType: "issue",
                githubLocked: isLocked,
                githubLockReason: lockReason,
                githubIssueUrl: issue.html_url,
                githubIssueNumber: issue.number,
                githubRepoFullName: link.repoFullName,
                githubMilestoneNumber: milestoneNumber,
                githubMilestoneTitle: milestoneTitle,
                githubAssignees: ghAssignees,
                githubLinkedPrs: linkedPrs as unknown as Prisma.InputJsonValue,
                columnId: targetColumnId,
              },
            });
          }
          if (subtasksChanged) {
            await reconcileSubtasks(
              existing.id,
              existing.subtasks || [],
              parsedBody.subtasks
            );
          }
        });
        updated += 1;
      }
    } else {
      if (isClosed && !link.includeClosed) continue;
      const targetColumnId = isClosed ? doneColId : openColId;
      const pos = nextPosByCol.get(targetColumnId) ?? 0;
      nextPosByCol.set(targetColumnId, pos + 1);

      createOps.push(async () => {
        const newTask = await db.task.create({
          data: {
            name: issue.title,
            description: parsedBody.description,
            labels,
            priority,
            attachments: [],
            due,
            completed: isClosed,
            position: pos,
            reporterId: link.connectedById,
            columnId: targetColumnId,
            githubIssueId: issueIdStr,
            githubIssueNumber: issue.number,
            githubIssueUrl: issue.html_url,
            githubState: issue.state,
            githubItemType: "issue",
            githubLocked: isLocked,
            githubLockReason: lockReason,
            githubRepoFullName: link.repoFullName,
            githubMilestoneNumber: milestoneNumber,
            githubMilestoneTitle: milestoneTitle,
            githubAssignees: ghAssignees,
            githubLinkedPrs: linkedPrs as unknown as Prisma.InputJsonValue,
            subtasks:
              parsedBody.subtasks.length > 0
                ? {
                    create: parsedBody.subtasks.map((st, idx) => ({
                      title: st.title,
                      completed: st.completed,
                      position: idx,
                    })),
                  }
                : undefined,
          },
          select: { id: true },
        });
        taskIdByIssueNumber.set(issue.number, newTask.id);
        existingCommentIdsByTask.set(newTask.id, new Set());
      });
      created += 1;
    }
  }

  // 2. Sync Pull Requests when `syncPullRequests` is enabled
  if (link.syncPullRequests) {
    for (const pr of allPrs) {
      const prIdStr = `pr:${pr.id}`;
      const isClosed = pr.state === "closed";
      const isMerged = Boolean(pr.merged_at);
      const isDraft = Boolean(pr.draft);
      const labels = extractLabels(pr.labels);
      const parsedBody = parseGitHubIssueBody(pr.body);
      const priority = parsedBody.priority || inferPriorityFromLabels(labels);
      const milestoneNumber = pr.milestone?.number ?? null;
      const milestoneTitle = pr.milestone?.title ?? null;
      const ghAssignees = Array.isArray(pr.assignees)
        ? pr.assignees.map((a) => a.login).filter(Boolean)
        : [];
      for (const login of ghAssignees) allGhAssigneeLogins.add(login);

      const isLocked = Boolean(pr.locked);
      const lockReason = pr.active_lock_reason || null;
      const headBranch = pr.head?.ref || null;
      const baseBranch = pr.base?.ref || null;

      const startDateObj = parsedBody.startDate
        ? new Date(parsedBody.startDate)
        : new Date(pr.created_at);
      const endDateObj = parsedBody.endDate
        ? new Date(parsedBody.endDate)
        : pr.milestone?.due_on
          ? new Date(pr.milestone.due_on)
          : new Date(startDateObj.getTime() + 86_400_000);
      const due = [startDateObj, endDateObj];

      const existing = existingByIssueId.get(prIdStr);
      if (existing) {
        const stateChanged =
          existing.githubState !== pr.state ||
          existing.githubPrMerged !== isMerged;
        const targetColumnId = stateChanged
          ? isClosed || isMerged
            ? doneColId
            : prColId
          : existing.columnId;

        const needsUpdate =
          existing.name !== pr.title ||
          (existing.description || "") !== parsedBody.description ||
          existing.completed !== (isClosed || isMerged) ||
          existing.githubState !== pr.state ||
          existing.githubPrMerged !== isMerged ||
          existing.githubPrDraft !== isDraft ||
          existing.githubPrHeadBranch !== headBranch ||
          existing.githubPrBaseBranch !== baseBranch ||
          existing.githubLocked !== isLocked ||
          (existing.githubLockReason || null) !== lockReason ||
          existing.columnId !== targetColumnId ||
          existing.priority !== priority ||
          existing.githubMilestoneNumber !== milestoneNumber ||
          existing.githubMilestoneTitle !== milestoneTitle ||
          JSON.stringify(existing.labels) !== JSON.stringify(labels) ||
          JSON.stringify(existing.githubAssignees || []) !==
            JSON.stringify(ghAssignees);

        const subtasksChanged =
          parsedBody.subtasks.length > 0 &&
          JSON.stringify(
            existing.subtasks.map((s) => ({
              title: s.title,
              completed: s.completed,
            }))
          ) !== JSON.stringify(parsedBody.subtasks);

        if (needsUpdate || subtasksChanged) {
          updateOps.push(async () => {
            if (needsUpdate) {
              await db.task.update({
                where: { id: existing.id },
                data: {
                  name: pr.title,
                  description: parsedBody.description,
                  labels,
                  priority,
                  completed: isClosed || isMerged,
                  githubState: pr.state,
                  githubItemType: "pr",
                  githubPrMerged: isMerged,
                  githubPrDraft: isDraft,
                  githubPrHeadBranch: headBranch,
                  githubPrBaseBranch: baseBranch,
                  githubLocked: isLocked,
                  githubLockReason: lockReason,
                  githubIssueUrl: pr.html_url,
                  githubIssueNumber: pr.number,
                  githubRepoFullName: link.repoFullName,
                  githubMilestoneNumber: milestoneNumber,
                  githubMilestoneTitle: milestoneTitle,
                  githubAssignees: ghAssignees,
                  columnId: targetColumnId,
                },
              });
            }
            if (subtasksChanged) {
              await reconcileSubtasks(
                existing.id,
                existing.subtasks || [],
                parsedBody.subtasks
              );
            }
          });
          updated += 1;
        }
      } else {
        if ((isClosed || isMerged) && !link.includeClosed) continue;
        const targetColumnId = isClosed || isMerged ? doneColId : prColId;
        const pos = nextPosByCol.get(targetColumnId) ?? 0;
        nextPosByCol.set(targetColumnId, pos + 1);

        createOps.push(async () => {
          const newTask = await db.task.create({
            data: {
              name: pr.title,
              description: parsedBody.description,
              labels,
              priority,
              attachments: [],
              due,
              completed: isClosed || isMerged,
              position: pos,
              reporterId: link.connectedById,
              columnId: targetColumnId,
              githubIssueId: prIdStr,
              githubIssueNumber: pr.number,
              githubIssueUrl: pr.html_url,
              githubState: pr.state,
              githubItemType: "pr",
              githubPrMerged: isMerged,
              githubPrDraft: isDraft,
              githubPrHeadBranch: headBranch,
              githubPrBaseBranch: baseBranch,
              githubLocked: isLocked,
              githubLockReason: lockReason,
              githubRepoFullName: link.repoFullName,
              githubMilestoneNumber: milestoneNumber,
              githubMilestoneTitle: milestoneTitle,
              githubAssignees: ghAssignees,
              subtasks:
                parsedBody.subtasks.length > 0
                  ? {
                      create: parsedBody.subtasks.map((st, idx) => ({
                        title: st.title,
                        completed: st.completed,
                        position: idx,
                      })),
                    }
                  : undefined,
            },
            select: { id: true },
          });
          taskIdByIssueNumber.set(pr.number, newTask.id);
          existingCommentIdsByTask.set(newTask.id, new Set());
        });
        created += 1;
      }
    }
  }

  for (let i = 0; i < createOps.length; i += 10) {
    await Promise.all(createOps.slice(i, i + 10).map((fn) => fn()));
  }
  for (let i = 0; i < updateOps.length; i += 10) {
    await Promise.all(updateOps.slice(i, i + 10).map((fn) => fn()));
  }

  if (repoComments.length > 0) {
    const commentsToInsert: Array<{
      taskId: string;
      messageType: "text";
      message: string;
      githubCommentId: string;
      githubAuthor: string | null;
      userId: string;
      createdAt: Date;
    }> = [];

    for (const c of repoComments) {
      const issueNum = parseIssueNumberFromUrl(c.issue_url);
      if (!issueNum) continue;
      const taskId = taskIdByIssueNumber.get(issueNum);
      if (!taskId) continue;

      const cid = String(c.id);
      const seen = existingCommentIdsByTask.get(taskId);
      if (seen?.has(cid)) continue;

      seen?.add(cid);
      const ghLogin = c.user?.login || null;
      const prefix = ghLogin ? `[@${ghLogin} on GitHub]\n` : "";
      commentsToInsert.push({
        taskId,
        messageType: "text",
        message: `${prefix}${(c.body || "").trim()}`,
        githubCommentId: cid,
        githubAuthor: ghLogin,
        userId: link.connectedById,
        createdAt: new Date(c.created_at),
      });
    }

    if (commentsToInsert.length > 0) {
      await db.comment.createMany({ data: commentsToInsert });
      updated += commentsToInsert.length;
    }
  }

  const totalSyncedCount = useIncremental
    ? existingTasks.length + created
    : issues.length + (link.syncPullRequests ? allPrs.length : 0);

  if (allGhAssigneeLogins.size > 0) {
    await ensureBoardMemberByGitHubLogins(
      link.boardId,
      Array.from(allGhAssigneeLogins),
      link.connectedById
    );
  }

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
    totalIssues: totalSyncedCount,
    repoFullName: link.repoFullName,
  };
}

/**
 * Full two-way push of a Kanban task (title, description, subtasks checklist, start/end dates,
 * priority, deep-link back to SSE Kanban, labels, milestone, GitHub assignees, and open/closed state).
 */
export async function pushTaskChangeToGitHub(input: {
  taskId: string;
  targetColumnId?: string;
  title?: string;
  description?: string | null;
  labels?: string[];
  completed?: boolean;
  milestoneNumber?: number | null;
  assignees?: string[];
  syncBody?: boolean;
}): Promise<void> {
  try {
    const task = await db.task.findUnique({
      where: { id: input.taskId },
      include: {
        column: {
          select: {
            id: true,
            topicId: true,
            topic: { select: { boardId: true } },
          },
        },
        subtasks: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
      },
    });
    if (!task?.githubIssueNumber || !task.column?.topicId) return;

    const link = await db.githubRepoLink.findUnique({
      where: { topicId: task.column.topicId },
    });
    if (
      !link ||
      !link.twoWaySync ||
      !link.installationId ||
      link.installationId === "public"
    ) {
      return;
    }

    let nextState: "open" | "closed" | undefined;
    if (typeof input.completed === "boolean") {
      nextState = input.completed ? "closed" : "open";
    } else if (input.targetColumnId && link.doneColumnId) {
      if (
        input.targetColumnId === link.doneColumnId &&
        task.githubState !== "closed"
      ) {
        nextState = "closed";
      } else if (
        input.targetColumnId !== link.doneColumnId &&
        task.githubState === "closed" &&
        !task.githubPrMerged
      ) {
        nextState = "open";
      }
    }

    const activeColumnId = input.targetColumnId || task.columnId;
    const kanbanUrl = buildKanbanTaskUrl({
      boardId: link.boardId,
      topicId: link.topicId,
      columnId: activeColumnId,
      taskId: task.id,
    });

    const shouldSyncBody =
      input.syncBody !== false &&
      (input.description !== undefined ||
        input.syncBody === true ||
        input.title !== undefined ||
        Boolean(input.targetColumnId));

    const body = shouldSyncBody
      ? composeGitHubIssueBody({
          description:
            input.description !== undefined
              ? input.description
              : task.description,
          subtasks: task.subtasks.map((s) => ({
            title: s.title,
            completed: s.completed,
          })),
          due: task.due,
          priority: task.priority,
          kanbanUrl,
        })
      : undefined;

    const ok = await updateGitHubIssue({
      installationId: link.installationId,
      owner: link.repoOwner,
      repo: link.repoName,
      issueNumber: task.githubIssueNumber,
      title: input.title ?? task.name,
      body,
      labels: input.labels ?? task.labels,
      state: nextState,
      milestone:
        input.milestoneNumber !== undefined
          ? input.milestoneNumber
          : undefined,
      assignees: input.assignees !== undefined ? input.assignees : undefined,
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
