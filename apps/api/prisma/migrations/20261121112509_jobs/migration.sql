-- CreateEnum
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('DRAFT', 'OPEN', 'PAUSED', 'CLOSED', 'FILLED');

-- CreateTable
CREATE TABLE "Job" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subjectCode" TEXT NOT NULL,
    "levels" "SchoolLevel"[],
    "curricula" "Curriculum"[],
    "employmentType" "EmploymentType" NOT NULL,
    "salaryMinKobo" INTEGER NOT NULL,
    "salaryMaxKobo" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "requirements" TEXT,
    "minYearsExperience" INTEGER,
    "stateCode" TEXT NOT NULL,
    "lga" TEXT NOT NULL,
    "startDate" DATE,
    "closesAt" DATE,
    "status" "JobStatus" NOT NULL DEFAULT 'DRAFT',
    "postedAt" TIMESTAMP(3),
    "createdByUserId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Job_slug_key" ON "Job"("slug");

-- CreateIndex
CREATE INDEX "Job_schoolId_idx" ON "Job"("schoolId");

-- CreateIndex
CREATE INDEX "Job_status_subjectCode_idx" ON "Job"("status", "subjectCode");

-- CreateIndex
CREATE INDEX "Job_status_stateCode_lga_idx" ON "Job"("status", "stateCode", "lga");
