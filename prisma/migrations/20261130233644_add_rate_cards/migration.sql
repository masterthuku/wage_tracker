-- AlterTable
ALTER TABLE "WorkSite" ADD COLUMN     "loadingRate" INTEGER NOT NULL DEFAULT 500,
ADD COLUMN     "pickingDroppingRate" INTEGER NOT NULL DEFAULT 500;

-- CreateTable
CREATE TABLE "RateCard" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "setupRate" INTEGER NOT NULL,
    "loadingRate" INTEGER NOT NULL,
    "pickingDroppingRate" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RateCard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RateCard_userId_idx" ON "RateCard"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "RateCard_userId_effectiveFrom_key" ON "RateCard"("userId", "effectiveFrom");

-- AddForeignKey
ALTER TABLE "RateCard" ADD CONSTRAINT "RateCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
