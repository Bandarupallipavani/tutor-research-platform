-- CreateEnum
CREATE TYPE "StudentChatRole" AS ENUM ('USER', 'ASSISTANT');


-- AlterTable
ALTER TABLE "ExperimentRun" ADD COLUMN     "questionId" TEXT,
ADD COLUMN     "repetition" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'STUDENT';

-- CreateTable
CREATE TABLE "StudentChat" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tutorKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "topicSlug" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentChat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentChatMessage" (
    "id" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "role" "StudentChatRole" NOT NULL,
    "content" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentQuizAttempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "questionIds" JSONB NOT NULL,
    "questionCount" INTEGER NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "StudentQuizAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentQuizAnswer" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "selectedOptionId" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "timeSpentSec" INTEGER NOT NULL,
    "answeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentQuizAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "autoVoice" BOOLEAN NOT NULL DEFAULT false,
    "voiceMode" TEXT NOT NULL DEFAULT 'summary',
    "speechRate" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "voiceName" TEXT,
    "textSize" TEXT NOT NULL DEFAULT 'normal',
    "dailyGoal" INTEGER NOT NULL DEFAULT 5,
    "preferredTutor" TEXT NOT NULL DEFAULT 'hybrid',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentPreference_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudentChat_userId_updatedAt_idx" ON "StudentChat"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "StudentChatMessage_chatId_createdAt_idx" ON "StudentChatMessage"("chatId", "createdAt");

-- CreateIndex
CREATE INDEX "StudentQuizAttempt_userId_startedAt_idx" ON "StudentQuizAttempt"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "StudentQuizAnswer_attemptId_idx" ON "StudentQuizAnswer"("attemptId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentQuizAnswer_attemptId_questionId_key" ON "StudentQuizAnswer"("attemptId", "questionId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentPreference_userId_key" ON "StudentPreference"("userId");

-- AddForeignKey
ALTER TABLE "StudentChat" ADD CONSTRAINT "StudentChat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentChatMessage" ADD CONSTRAINT "StudentChatMessage_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "StudentChat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentQuizAttempt" ADD CONSTRAINT "StudentQuizAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentQuizAnswer" ADD CONSTRAINT "StudentQuizAnswer_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "StudentQuizAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentQuizAnswer" ADD CONSTRAINT "StudentQuizAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "AssessmentQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentQuizAnswer" ADD CONSTRAINT "StudentQuizAnswer_selectedOptionId_fkey" FOREIGN KEY ("selectedOptionId") REFERENCES "AssessmentOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentPreference" ADD CONSTRAINT "StudentPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExperimentRun" ADD CONSTRAINT "ExperimentRun_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "AssessmentQuestion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
