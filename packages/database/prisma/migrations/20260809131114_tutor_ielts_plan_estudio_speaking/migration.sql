-- CreateEnum
CREATE TYPE "ExamTarget" AS ENUM ('NONE', 'IELTS_GENERAL', 'IELTS_ACADEMIC', 'CELPIP_GENERAL');

-- CreateEnum
CREATE TYPE "ConversationKind" AS ENUM ('FREE_TALK', 'ONBOARDING_INTERVIEW', 'SPEAKING_ASSESSMENT', 'EXAM_PRACTICE', 'LESSON');

-- CreateEnum
CREATE TYPE "StudyPlanStatus" AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "StudyItemKind" AS ENUM ('VOCABULARY', 'GRAMMAR', 'SPEAKING', 'LISTENING', 'READING', 'WRITING', 'EXAM_DRILL', 'MOCK_EXAM');

-- CreateEnum
CREATE TYPE "StudyItemStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'DONE', 'SKIPPED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OnboardingStep" ADD VALUE 'INTERVIEW_IN_PROGRESS';
ALTER TYPE "OnboardingStep" ADD VALUE 'INTERVIEW_DONE';
ALTER TYPE "OnboardingStep" ADD VALUE 'SPEAKING_DONE';
ALTER TYPE "OnboardingStep" ADD VALUE 'PLAN_READY';

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "kind" "ConversationKind" NOT NULL DEFAULT 'FREE_TALK',
ADD COLUMN     "sessionId" TEXT,
ALTER COLUMN "userId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "onboarding_sessions" ADD COLUMN     "examDate" DATE,
ADD COLUMN     "examTarget" "ExamTarget" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "interviewNotesEs" TEXT,
ADD COLUMN     "motivationEs" TEXT,
ADD COLUMN     "targetBand" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "user_goals" ADD COLUMN     "examDate" DATE,
ADD COLUMN     "examTarget" "ExamTarget" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "motivationEs" TEXT,
ADD COLUMN     "targetBand" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "study_plans" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "StudyPlanStatus" NOT NULL DEFAULT 'DRAFT',
    "examTarget" "ExamTarget" NOT NULL DEFAULT 'NONE',
    "targetBand" DOUBLE PRECISION,
    "examDate" DATE,
    "startLevel" "CefrLevel" NOT NULL,
    "targetLevel" "CefrLevel" NOT NULL,
    "weeks" INTEGER NOT NULL,
    "hoursPerWeek" DOUBLE PRECISION NOT NULL DEFAULT 3.5,
    "summaryEs" TEXT NOT NULL,
    "focusSkills" "SkillType"[] DEFAULT ARRAY[]::"SkillType"[],
    "generatedByModel" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "activatedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "study_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "study_plan_items" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "weekNumber" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "kind" "StudyItemKind" NOT NULL,
    "skill" "SkillType" NOT NULL,
    "titleEs" TEXT NOT NULL,
    "titleEn" TEXT,
    "descriptionEs" TEXT NOT NULL,
    "focusPoints" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 15,
    "lessonId" TEXT,
    "status" "StudyItemStatus" NOT NULL DEFAULT 'PENDING',
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "study_plan_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "speaking_assessments" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "sessionId" TEXT,
    "conversationId" TEXT,
    "examTarget" "ExamTarget" NOT NULL DEFAULT 'IELTS_GENERAL',
    "fluencyBand" DOUBLE PRECISION NOT NULL,
    "lexicalBand" DOUBLE PRECISION NOT NULL,
    "grammarBand" DOUBLE PRECISION NOT NULL,
    "pronunciationBand" DOUBLE PRECISION NOT NULL,
    "overallBand" DOUBLE PRECISION NOT NULL,
    "cefrLevel" "CefrLevel" NOT NULL,
    "promptEn" TEXT NOT NULL,
    "transcript" TEXT NOT NULL,
    "strengthsEs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "weaknessesEs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "feedbackEs" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "speaking_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "study_plans_userId_status_idx" ON "study_plans"("userId", "status");

-- CreateIndex
CREATE INDEX "study_plan_items_planId_weekNumber_sortOrder_idx" ON "study_plan_items"("planId", "weekNumber", "sortOrder");

-- CreateIndex
CREATE INDEX "study_plan_items_lessonId_idx" ON "study_plan_items"("lessonId");

-- CreateIndex
CREATE INDEX "speaking_assessments_userId_createdAt_idx" ON "speaking_assessments"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "speaking_assessments_sessionId_idx" ON "speaking_assessments"("sessionId");

-- CreateIndex
CREATE INDEX "conversations_sessionId_idx" ON "conversations"("sessionId");

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "onboarding_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_plans" ADD CONSTRAINT "study_plans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_plan_items" ADD CONSTRAINT "study_plan_items_planId_fkey" FOREIGN KEY ("planId") REFERENCES "study_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_plan_items" ADD CONSTRAINT "study_plan_items_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "speaking_assessments" ADD CONSTRAINT "speaking_assessments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "speaking_assessments" ADD CONSTRAINT "speaking_assessments_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "onboarding_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "speaking_assessments" ADD CONSTRAINT "speaking_assessments_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
