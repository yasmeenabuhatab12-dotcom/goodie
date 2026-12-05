-- Reject with a reason, and flag profile changes made after approval
ALTER TYPE "VendorStatus" ADD VALUE 'REJECTED';

ALTER TABLE "Vendor" ADD COLUMN "reviewNote" TEXT,
ADD COLUMN "reviewedAt" TIMESTAMP(3),
ADD COLUMN "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "changedAfterApprovalAt" TIMESTAMP(3);

UPDATE "Vendor" SET "submittedAt" = "createdAt";
