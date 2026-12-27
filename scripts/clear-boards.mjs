import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const before = await prisma.board.count();
  if (before === 0) {
    console.log("No previous boards found in database.");
    return;
  }

  const [likes, assignees, comments, tasks, columns, topics, boards] =
    await Promise.all([
      prisma.taskLike.deleteMany({}),
      prisma.taskAssignee.deleteMany({}),
      prisma.comment.deleteMany({}),
      prisma.subtask.deleteMany({}),
      prisma.task.deleteMany({}),
      prisma.column.deleteMany({}),
      prisma.topic.deleteMany({}),
      prisma.githubRepoLink.deleteMany({}),
      prisma.boardMember.deleteMany({}),
      prisma.board.deleteMany({}),
    ]);

  console.log(
    `Cleared previous boards: ${boards.count} boards, ${topics.count} topics, ${columns.count} columns, ${tasks.count} tasks, ${comments.count} comments, ${assignees.count} assignees, ${likes.count} likes.`
  );
}

main()
  .catch((err) => {
    console.error("Failed to clear previous boards:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
