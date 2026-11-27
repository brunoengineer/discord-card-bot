-- CreateTable
CREATE TABLE "Member" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "verifiedAt" DATETIME,
    "email" TEXT,
    "emailConsentAt" DATETIME,
    "registeredAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Season" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "number" INTEGER NOT NULL,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" DATETIME,
    "resetById" TEXT
);

-- CreateTable
CREATE TABLE "CardOwnership" (
    "memberId" TEXT NOT NULL,
    "cardId" INTEGER NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "firstAcquiredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAcquiredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("memberId", "cardId"),
    CONSTRAINT "CardOwnership_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CardEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "seasonId" INTEGER NOT NULL,
    "memberId" TEXT NOT NULL,
    "cardId" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "byModId" TEXT,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CardEvent_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Drop" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "seasonId" INTEGER NOT NULL,
    "channelId" TEXT NOT NULL,
    "messageId" TEXT,
    "cardId" INTEGER NOT NULL,
    "spawnedBy" TEXT NOT NULL,
    "spawnedById" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "claimedById" TEXT,
    "claimedAt" DATETIME
);

-- CreateTable
CREATE TABLE "MemberStats" (
    "memberId" TEXT NOT NULL PRIMARY KEY,
    "uniqueCount" INTEGER NOT NULL DEFAULT 0,
    "totalCount" INTEGER NOT NULL DEFAULT 0,
    "uniqueCountAt" DATETIME,
    "bestHandScore" INTEGER NOT NULL DEFAULT 0,
    "bestHandLabel" TEXT,
    "bestHandCards" TEXT,
    "bestHandAt" DATETIME,
    CONSTRAINT "MemberStats_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PointLedger" (
    "memberId" TEXT NOT NULL,
    "suit" TEXT NOT NULL,
    "points" REAL NOT NULL DEFAULT 0,
    "dayKey" TEXT NOT NULL DEFAULT '',
    "dailyCards" INTEGER NOT NULL DEFAULT 0,
    "weekKey" TEXT NOT NULL DEFAULT '',
    "weeklyCards" INTEGER NOT NULL DEFAULT 0,
    "lastPointAt" DATETIME,

    PRIMARY KEY ("memberId", "suit")
);

-- CreateTable
CREATE TABLE "ActivityFingerprint" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "memberId" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "RewardedMessage" (
    "messageId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "points" REAL NOT NULL DEFAULT 0,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("messageId", "kind")
);

-- CreateTable
CREATE TABLE "ReactionCredit" (
    "messageId" TEXT NOT NULL,
    "reactorId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("messageId", "reactorId")
);

-- CreateTable
CREATE TABLE "DailyActivity" (
    "memberId" TEXT NOT NULL,
    "dayKey" TEXT NOT NULL,
    "heartPoints" REAL NOT NULL DEFAULT 0,

    PRIMARY KEY ("memberId", "dayKey")
);

-- CreateTable
CREATE TABLE "GameDaily" (
    "memberId" TEXT NOT NULL,
    "dayKey" TEXT NOT NULL,
    "plays" INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY ("memberId", "dayKey")
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "token" TEXT NOT NULL PRIMARY KEY,
    "memberId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "GuildSetting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SeasonSnapshot" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "seasonId" INTEGER NOT NULL,
    "rank" INTEGER NOT NULL,
    "memberId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "bestHandLabel" TEXT NOT NULL,
    "bestHandScore" INTEGER NOT NULL,
    "uniqueCount" INTEGER NOT NULL,
    "achievedAt" DATETIME NOT NULL,
    CONSTRAINT "SeasonSnapshot_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AllTimeStats" (
    "memberId" TEXT NOT NULL PRIMARY KEY,
    "totalCardsReceived" INTEGER NOT NULL DEFAULT 0,
    "totalCardsAt" DATETIME,
    "distinctCardsEver" INTEGER NOT NULL DEFAULT 0,
    "distinctCardsAt" DATETIME,
    "interactions" INTEGER NOT NULL DEFAULT 0,
    "interactionsAt" DATETIME,
    "qualifyingMessages" INTEGER NOT NULL DEFAULT 0,
    "reactionsReceived" INTEGER NOT NULL DEFAULT 0,
    "dropsClaimed" INTEGER NOT NULL DEFAULT 0,
    "memesApproved" INTEGER NOT NULL DEFAULT 0,
    "suggestionsApproved" INTEGER NOT NULL DEFAULT 0,
    "gamesPlayed" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "AllTimeStats_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AllTimeCardSeen" (
    "memberId" TEXT NOT NULL,
    "cardId" INTEGER NOT NULL,
    "firstSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("memberId", "cardId"),
    CONSTRAINT "AllTimeCardSeen_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Member_email_key" ON "Member"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Season_number_key" ON "Season"("number");

-- CreateIndex
CREATE INDEX "CardEvent_memberId_idx" ON "CardEvent"("memberId");

-- CreateIndex
CREATE INDEX "CardEvent_seasonId_idx" ON "CardEvent"("seasonId");

-- CreateIndex
CREATE UNIQUE INDEX "Drop_messageId_key" ON "Drop"("messageId");

-- CreateIndex
CREATE INDEX "Drop_status_idx" ON "Drop"("status");

-- CreateIndex
CREATE INDEX "MemberStats_bestHandScore_idx" ON "MemberStats"("bestHandScore");

-- CreateIndex
CREATE INDEX "ActivityFingerprint_memberId_at_idx" ON "ActivityFingerprint"("memberId", "at");

-- CreateIndex
CREATE INDEX "ReactionCredit_messageId_idx" ON "ReactionCredit"("messageId");

-- CreateIndex
CREATE INDEX "DailyActivity_dayKey_idx" ON "DailyActivity"("dayKey");

-- CreateIndex
CREATE INDEX "VerificationToken_memberId_idx" ON "VerificationToken"("memberId");

-- CreateIndex
CREATE INDEX "SeasonSnapshot_memberId_idx" ON "SeasonSnapshot"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "SeasonSnapshot_seasonId_rank_key" ON "SeasonSnapshot"("seasonId", "rank");
