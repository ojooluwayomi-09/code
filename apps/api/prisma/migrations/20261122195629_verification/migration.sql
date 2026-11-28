-- CreateEnum
CREATE TYPE "CheckType" AS ENUM ('ID_DOCUMENT', 'DEGREE', 'TRCN');

-- CreateEnum
CREATE TYPE "CheckStatus" AS ENUM ('IN_REVIEW', 'VERIFIED', 'REJECTED');

-- AlterEnum
ALTER TYPE "MediaKind" ADD VALUE 'VERIFICATION_DOCUMENT';

-- AlterTable
ALTER TABLE "School" ADD COLUMN     "verificationDecidedAt" TIMESTAMP(3),
ADD COLUMN     "verificationDecidedBy" UUID,
ADD COLUMN     "verificationNote" TEXT;

-- AlterTable
ALTER TABLE "TeacherProfile" ADD COLUMN     "verifiedCheckCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "VerificationCheck" (
    "id" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "type" "CheckType" NOT NULL,
    "status" "CheckStatus" NOT NULL DEFAULT 'IN_REVIEW',
    "evidenceAssetId" UUID,
    "documentNumber" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedByUserId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "evidenceDeleteAt" TIMESTAMP(3),

    CONSTRAINT "VerificationCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationDocumentView" (
    "id" UUID NOT NULL,
    "checkId" UUID NOT NULL,
    "viewerUserId" UUID NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationDocumentView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VerificationCheck_status_submittedAt_idx" ON "VerificationCheck"("status", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationCheck_teacherId_type_key" ON "VerificationCheck"("teacherId", "type");

-- CreateIndex
CREATE INDEX "VerificationDocumentView_checkId_at_idx" ON "VerificationDocumentView"("checkId", "at");

-- AddForeignKey
ALTER TABLE "VerificationDocumentView" ADD CONSTRAINT "VerificationDocumentView_checkId_fkey" FOREIGN KEY ("checkId") REFERENCES "VerificationCheck"("id") ON DELETE CASCADE ON UPDATE CASCADE;
