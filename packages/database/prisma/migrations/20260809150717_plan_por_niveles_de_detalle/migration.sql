-- AlterTable
ALTER TABLE "study_plans" ADD COLUMN     "detailedUntilWeek" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "weekThemes" JSONB;
