-- CreateEnum
CREATE TYPE "Curriculum" AS ENUM ('NIGERIAN', 'BRITISH', 'IGCSE', 'MONTESSORI', 'AMERICAN', 'IB');

-- CreateEnum
CREATE TYPE "SchoolLevel" AS ENUM ('CRECHE_NURSERY', 'PRIMARY', 'JSS', 'SSS');

-- CreateEnum
CREATE TYPE "EducationLevel" AS ENUM ('NCE', 'OND', 'HND', 'BACHELORS', 'PGDE', 'MASTERS', 'PHD');

-- CreateEnum
CREATE TYPE "SchoolVerificationStatus" AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SchoolMemberRole" AS ENUM ('OWNER', 'ADMIN', 'RECRUITER');

-- CreateEnum
CREATE TYPE "BadgeTier" AS ENUM ('NEW', 'VERIFIED', 'TOP_RATED');

-- CreateTable
CREATE TABLE "School" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "stateCode" TEXT NOT NULL,
    "lga" TEXT NOT NULL,
    "addressLine" TEXT NOT NULL,
    "curricula" "Curriculum"[],
    "levels" "SchoolLevel"[],
    "phone" TEXT,
    "email" TEXT,
    "website" TEXT,
    "description" TEXT,
    "verificationStatus" "SchoolVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "cacNumber" TEXT,
    "verificationRequestedAt" TIMESTAMP(3),
    "schoolsCompassId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "School_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolMember" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "SchoolMemberRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SchoolMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeacherProfile" (
    "userId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "headline" TEXT,
    "bio" TEXT,
    "educationLevel" "EducationLevel",
    "yearsExperience" INTEGER,
    "stateCode" TEXT,
    "lga" TEXT,
    "maxCommuteKm" INTEGER,
    "salaryMinKobo" INTEGER,
    "salaryMaxKobo" INTEGER,
    "curricula" "Curriculum"[] DEFAULT ARRAY[]::"Curriculum"[],
    "videoEmbedUrl" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "strengthPercent" INTEGER NOT NULL DEFAULT 0,
    "badgeTier" "BadgeTier" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeacherProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "TeacherSubject" (
    "id" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "subjectCode" TEXT NOT NULL,
    "levels" "SchoolLevel"[],
    "yearsExperience" INTEGER,

    CONSTRAINT "TeacherSubject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AvailabilitySlot" (
    "id" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,

    CONSTRAINT "AvailabilitySlot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "School_slug_key" ON "School"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "School_schoolsCompassId_key" ON "School"("schoolsCompassId");

-- CreateIndex
CREATE INDEX "School_stateCode_lga_idx" ON "School"("stateCode", "lga");

-- CreateIndex
CREATE INDEX "SchoolMember_userId_idx" ON "SchoolMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SchoolMember_schoolId_userId_key" ON "SchoolMember"("schoolId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "TeacherProfile_slug_key" ON "TeacherProfile"("slug");

-- CreateIndex
CREATE INDEX "TeacherProfile_stateCode_lga_idx" ON "TeacherProfile"("stateCode", "lga");

-- CreateIndex
CREATE INDEX "TeacherSubject_subjectCode_idx" ON "TeacherSubject"("subjectCode");

-- CreateIndex
CREATE UNIQUE INDEX "TeacherSubject_teacherId_subjectCode_key" ON "TeacherSubject"("teacherId", "subjectCode");

-- CreateIndex
CREATE INDEX "AvailabilitySlot_teacherId_idx" ON "AvailabilitySlot"("teacherId");

-- AddForeignKey
ALTER TABLE "SchoolMember" ADD CONSTRAINT "SchoolMember_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherSubject" ADD CONSTRAINT "TeacherSubject_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "TeacherProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvailabilitySlot" ADD CONSTRAINT "AvailabilitySlot_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "TeacherProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
