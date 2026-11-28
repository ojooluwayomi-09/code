-- CreateEnum
CREATE TYPE "ViewTarget" AS ENUM ('TEACHER', 'JOB');

-- CreateTable
CREATE TABLE "PageView" (
    "id" UUID NOT NULL,
    "target" "ViewTarget" NOT NULL,
    "targetId" UUID NOT NULL,
    "viewerKey" TEXT NOT NULL,
    "viewerSchoolId" UUID,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PageView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PageView_target_targetId_day_idx" ON "PageView"("target", "targetId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "PageView_target_targetId_viewerKey_day_key" ON "PageView"("target", "targetId", "viewerKey", "day");
