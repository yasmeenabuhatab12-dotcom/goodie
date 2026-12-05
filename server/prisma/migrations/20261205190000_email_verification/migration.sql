-- Confirm each user's email with a 6-digit code
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
ADD COLUMN "emailCodeHash" TEXT,
ADD COLUMN "emailCodeExpiresAt" TIMESTAMP(3),
ADD COLUMN "emailCodeAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "emailCodeSentAt" TIMESTAMP(3),
ADD COLUMN "emailCodeSendCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "emailCodeWindowStart" TIMESTAMP(3);

-- Accounts made before this change are not asked for a code.
UPDATE "User" SET "emailVerifiedAt" = "createdAt";
