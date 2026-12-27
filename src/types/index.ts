import type { Prisma, Subtask } from "@prisma/client";

export interface IKanbanLinkedPr {
  number: number;
  title: string;
  state: "open" | "closed";
  merged: boolean;
  draft: boolean;
  htmlUrl: string;
  headRef?: string | null;
  baseRef?: string | null;
}

export interface IKanbanAccess {
  boardId: string;
  boardType: "board" | "topic";
  boardTitle: string;
  boardDescription: string;
  visibility: "public" | "private" | "unlisted";
  ownerName: string;
  ownerUsername: string | null;
  isOwner: boolean;
  isInvited: boolean;
  canView: boolean;
  canEdit: boolean;
  canManage: boolean;
}

export type IKanbanAccessError = "unauthorized" | "forbidden" | "not_found" | null;

export interface IKanbanMoveDelta {
  type: "column" | "task";
  sourceDroppableId: string;
  destDroppableId: string;
  sourceIndex: number;
  destIndex: number;
}

export interface IKanbanGitHubLink {
  id: string;
  installationId: string;
  repoOwner: string;
  repoName: string;
  repoFullName: string;
  openColumnId: string | null;
  doneColumnId: string | null;
  prColumnId: string | null;
  syncPullRequests: boolean;
  autoSync: boolean;
  includeClosed: boolean;
  twoWaySync: boolean;
  lastSyncedAt: string | null;
  lastSyncCount: number;
}

export type IKanbanState = {
  isLoading: boolean;
  error: Error | string | null;
  accessError: IKanbanAccessError;
  access: IKanbanAccess | null;
  githubLink: IKanbanGitHubLink | null;
  board: IKanbanBoard | null;
  currentTopic: IKanbanTopic | null;
  currentTask: IKanbanTask | null;
};

export type IKanbanSubtask = Subtask;

export type IKanbanTask = Prisma.TaskGetPayload<{
  omit: {
    reporterId: true;
    columnId: false;
  };
  include: {
    reporter: {
      omit: {
        emailVerified: true;
        twoFactorEnabled: true;
        displayUsername: true;
        email: true;
        username: true;
        createdAt: true;
        updatedAt: true;
      };
    };
    assignee: {
      omit: {
        id: false;
        taskId: true;
        userId: true;
      };
      include: {
        user: {
          omit: {
            emailVerified: true;
            twoFactorEnabled: true;
            displayUsername: true;
            email: true;
            username: true;
            createdAt: true;
            updatedAt: true;
          };
        };
      };
    };
    comments: {
      omit: {
        userId: true;
      };
      include: {
        user: {
          omit: {
            emailVerified: true;
            twoFactorEnabled: true;
            displayUsername: true;
            username: true;
            createdAt: true;
            updatedAt: true;
          };
        };
      };
    };
    subtasks: true;
    _count: {
      select: { taskLikes: true };
    };
  };
}>;

export type IKanbanColumn = Prisma.ColumnGetPayload<{
  omit: { topicId: true };
  include: {
    tasks: {
      omit: {
        reporterId: true;
        columnId: false;
      };
      include: {
        reporter: {
          omit: {
            emailVerified: true;
            twoFactorEnabled: true;
            displayUsername: true;
            email: true;
            username: true;
            createdAt: true;
            updatedAt: true;
          };
        };
        assignee: {
          omit: {
            id: false;
            taskId: true;
            userId: true;
          };
          include: {
            user: {
              omit: {
                emailVerified: true;
                twoFactorEnabled: true;
                displayUsername: true;
                email: true;
                username: true;
                createdAt: true;
                updatedAt: true;
              };
            };
          };
        };
        comments: {
          omit: {
            userId: true;
          };
          include: {
            user: {
              omit: {
                emailVerified: true;
                twoFactorEnabled: true;
                displayUsername: true;
                username: true;
                createdAt: true;
                updatedAt: true;
              };
            };
          };
        };
        subtasks: true;
        _count: {
          select: { taskLikes: true };
        };
      };
    };
  };
}>;

export type IKanbanTopic = Prisma.TopicGetPayload<{
  omit: {
    userId: true;
    boardId: true;
  };
  include: {
    user: {
      omit: {
        emailVerified: true;
        twoFactorEnabled: true;
        displayUsername: true;
        username: true;
        createdAt: true;
        updatedAt: true;
      };
    };
    columns: {
      omit: { topicId: true };
      include: {
        tasks: {
          omit: {
            reporterId: true;
            columnId: false;
          };
          include: {
            reporter: {
              omit: {
                emailVerified: true;
                twoFactorEnabled: true;
                displayUsername: true;
                email: true;
                username: true;
                createdAt: true;
                updatedAt: true;
              };
            };
            assignee: {
              omit: {
                id: false;
                taskId: true;
                userId: true;
              };
              include: {
                user: {
                  omit: {
                    emailVerified: true;
                    twoFactorEnabled: true;
                    displayUsername: true;
                    email: true;
                    username: true;
                    createdAt: true;
                    updatedAt: true;
                  };
                };
              };
            };
            comments: {
              omit: {
                userId: true;
              };
              include: {
                user: {
                  omit: {
                    emailVerified: true;
                    twoFactorEnabled: true;
                    displayUsername: true;
                    username: true;
                    createdAt: true;
                    updatedAt: true;
                  };
                };
              };
            };
            subtasks: true;
            _count: {
              select: { taskLikes: true };
            };
          };
        };
      };
    };
  };
}>;

export type IKanbanBoard = Prisma.BoardGetPayload<{
  omit: {
    userId: true;
    organizationId: true;
  };
  include: {
    user: {
      omit: {
        emailVerified: true;
        twoFactorEnabled: true;
        displayUsername: true;
        username: true;
        createdAt: true;
        updatedAt: true;
      };
    };
    organization: true;
    topic: {
      omit: {
        userId: true;
        boardId: true;
      };
      include: {
        user: {
          omit: {
            emailVerified: true;
            twoFactorEnabled: true;
            displayUsername: true;
            username: true;
            createdAt: true;
            updatedAt: true;
          };
        };
        columns: {
          omit: { topicId: true };
          include: {
            tasks: {
              omit: {
                reporterId: true;
                columnId: false;
              };
              include: {
                reporter: {
                  omit: {
                    emailVerified: true;
                    twoFactorEnabled: true;
                    displayUsername: true;
                    email: true;
                    username: true;
                    createdAt: true;
                    updatedAt: true;
                  };
                };
                assignee: {
                  omit: {
                    id: false;
                    taskId: true;
                    userId: true;
                  };
                  include: {
                    user: {
                      omit: {
                        emailVerified: true;
                        twoFactorEnabled: true;
                        displayUsername: true;
                        email: true;
                        username: true;
                        createdAt: true;
                        updatedAt: true;
                      };
                    };
                  };
                };
                comments: {
                  omit: {
                    userId: true;
                    taskId: true;
                    updatedAt: true;
                  };
                  include: {
                    user: {
                      omit: {
                        id: true;
                        emailVerified: true;
                        twoFactorEnabled: true;
                        displayUsername: true;
                        username: true;
                        createdAt: true;
                        updatedAt: true;
                      };
                    };
                  };
                };
                subtasks: true;
                _count: {
                  select: { taskLikes: true };
                };
              };
            };
          };
        };
      };
    };
  };
}>;

export type IKanbanComment = Prisma.CommentGetPayload<{
  omit: {
    userId: true;
  };
  include: {
    user: {
      omit: {
        emailVerified: true;
        twoFactorEnabled: true;
        displayUsername: true;
        username: true;
        createdAt: true;
        updatedAt: true;
      };
    };
  };
}>;
