-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ModerationActionType" ADD VALUE 'HIDE';
ALTER TYPE "ModerationActionType" ADD VALUE 'SUSPEND';
ALTER TYPE "ModerationActionType" ADD VALUE 'RESTORE';
ALTER TYPE "ModerationActionType" ADD VALUE 'REINSTATE';
ALTER TYPE "ModerationActionType" ADD VALUE 'AUTO_HIDE';

-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "hiddenByModerationAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "removedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ModerationAction" ADD COLUMN     "affectedUserIds" UUID[],
ALTER COLUMN "adminUserId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "TeacherProfile" ADD COLUMN     "hiddenByModerationAt" TIMESTAMP(3);

