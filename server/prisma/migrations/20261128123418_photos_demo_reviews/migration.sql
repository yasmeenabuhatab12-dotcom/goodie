/*
  Warnings:

  - Added the required column `vendorId` to the `Review` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Bag" ADD COLUMN     "photoUrl" TEXT;

-- AlterTable
ALTER TABLE "Review" ADD COLUMN     "vendorId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN     "isDemo" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Review_vendorId_idx" ON "Review"("vendorId");
