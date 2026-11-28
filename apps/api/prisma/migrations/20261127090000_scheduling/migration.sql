-- CreateEnum
CREATE TYPE "InterviewMode" AS ENUM ('IN_PERSON', 'VIDEO', 'PHONE');

-- CreateEnum
CREATE TYPE "InterviewStatus" AS ENUM ('PROPOSED', 'BOOKED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InterviewSide" AS ENUM ('TEACHER', 'SCHOOL');

-- CreateTable
CREATE TABLE "Interview" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "proposedByUserId" UUID NOT NULL,
    "status" "InterviewStatus" NOT NULL DEFAULT 'PROPOSED',
    "mode" "InterviewMode" NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "location" TEXT,
    "notes" TEXT,
    "bookedSlotId" UUID,
    "bookedStartsAt" TIMESTAMP(3),
    "cancelledBy" "InterviewSide",
    "cancelReason" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "reminded24hAt" TIMESTAMP(3),
    "reminded1hAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Interview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewSlot" (
    "id" UUID NOT NULL,
    "interviewId" UUID NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewSlot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Interview_applicationId_createdAt_idx" ON "Interview"("applicationId", "createdAt");

-- CreateIndex
CREATE INDEX "Interview_status_bookedStartsAt_idx" ON "Interview"("status", "bookedStartsAt");

-- CreateIndex
CREATE INDEX "Interview_teacherId_status_idx" ON "Interview"("teacherId", "status");

-- CreateIndex
CREATE INDEX "Interview_schoolId_status_idx" ON "Interview"("schoolId", "status");

-- CreateIndex
CREATE INDEX "InterviewSlot_interviewId_startsAt_idx" ON "InterviewSlot"("interviewId", "startsAt");

-- AddForeignKey
ALTER TABLE "InterviewSlot" ADD CONSTRAINT "InterviewSlot_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

