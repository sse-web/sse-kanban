import type { Prisma } from "@prisma/client";

export const SAFE_USER_OMIT = {
  emailVerified: true,
  twoFactorEnabled: true,
  displayUsername: true,
  username: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const SAFE_USER_NO_EMAIL_OMIT = {
  ...SAFE_USER_OMIT,
  email: true,
} as const;

export const TASK_INCLUDE = {
  reporter: {
    omit: SAFE_USER_NO_EMAIL_OMIT,
  },
  assignee: {
    omit: {
      id: false,
      taskId: true,
      userId: true,
    },
    include: {
      user: {
        omit: SAFE_USER_NO_EMAIL_OMIT,
      },
    },
  },
  comments: {
    orderBy: { createdAt: "asc" as const },
    include: {
      user: {
        omit: SAFE_USER_OMIT,
      },
    },
  },
  subtasks: {
    orderBy: [
      { position: "asc" as const },
      { createdAt: "asc" as const },
    ] as Prisma.SubtaskOrderByWithRelationInput[],
  },
  _count: {
    select: { taskLikes: true },
  },
} satisfies Prisma.TaskInclude;

export const TASK_OMIT = {
  reporterId: true,
  columnId: false,
} as const;
