export type OrganizationRole = "owner" | "admin" | "member" | (string & {});

export interface SseUser {
  id: string;
  name: string;
  email: string;
  username: string | null;
  githubUsername?: string | null;
  image: string | null;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  role: string;
  roles: string[];
  permissions: string[];
  verified: boolean;
}

export interface SseSessionInfo {
  userId: string;
  expiresAt: string;
  provider: "sse-accounts";
}

export interface Session {
  user: SseUser;
  session: SseSessionInfo;
}
