-- CreateEnum
CREATE TYPE "SublevelKind" AS ENUM ('VOCAB', 'GRAMMAR', 'LISTENING', 'SPEAKING', 'REVIEW');

-- CreateTable
CREATE TABLE "worlds" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "descriptionEs" TEXT,
    "cefr" "CefrLevel" NOT NULL,
    "colorHex" TEXT NOT NULL DEFAULT '#6FB7E8',
    "emoji" TEXT NOT NULL DEFAULT '🏔',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "worlds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "levels" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "topicEs" TEXT NOT NULL,
    "isBoss" BOOLEAN NOT NULL DEFAULT false,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sublevels" (
    "id" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "kind" "SublevelKind" NOT NULL,
    "lessonId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sublevels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sublevel_progress" (
    "userId" TEXT NOT NULL,
    "sublevelId" TEXT NOT NULL,
    "stars" INTEGER NOT NULL DEFAULT 0,
    "bestScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "viaPlacement" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_sublevel_progress_pkey" PRIMARY KEY ("userId","sublevelId")
);

-- CreateIndex
CREATE UNIQUE INDEX "worlds_slug_key" ON "worlds"("slug");

-- CreateIndex
CREATE INDEX "worlds_order_idx" ON "worlds"("order");

-- CreateIndex
CREATE INDEX "levels_worldId_order_idx" ON "levels"("worldId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "levels_worldId_slug_key" ON "levels"("worldId", "slug");

-- CreateIndex
CREATE INDEX "sublevels_lessonId_idx" ON "sublevels"("lessonId");

-- CreateIndex
CREATE UNIQUE INDEX "sublevels_levelId_order_key" ON "sublevels"("levelId", "order");

-- CreateIndex
CREATE INDEX "user_sublevel_progress_userId_completedAt_idx" ON "user_sublevel_progress"("userId", "completedAt");

-- AddForeignKey
ALTER TABLE "levels" ADD CONSTRAINT "levels_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sublevels" ADD CONSTRAINT "sublevels_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sublevels" ADD CONSTRAINT "sublevels_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sublevel_progress" ADD CONSTRAINT "user_sublevel_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sublevel_progress" ADD CONSTRAINT "user_sublevel_progress_sublevelId_fkey" FOREIGN KEY ("sublevelId") REFERENCES "sublevels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
