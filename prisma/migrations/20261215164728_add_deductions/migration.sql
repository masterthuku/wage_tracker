-- CreateEnum
CREATE TYPE "DeductionCategory" AS ENUM ('PPE', 'LOST_ITEM', 'OTHER');

-- CreateTable
CREATE TABLE "DeductionItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" "DeductionCategory" NOT NULL DEFAULT 'OTHER',
    "totalAmount" INTEGER NOT NULL,
    "incurredAt" DATE NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeductionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Deduction" (
    "id" TEXT NOT NULL,
    "workPeriodId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Deduction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DeductionItem_userId_idx" ON "DeductionItem"("userId");

-- CreateIndex
CREATE INDEX "Deduction_workPeriodId_idx" ON "Deduction"("workPeriodId");

-- CreateIndex
CREATE INDEX "Deduction_itemId_idx" ON "Deduction"("itemId");

-- AddForeignKey
ALTER TABLE "DeductionItem" ADD CONSTRAINT "DeductionItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deduction" ADD CONSTRAINT "Deduction_workPeriodId_fkey" FOREIGN KEY ("workPeriodId") REFERENCES "WorkPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deduction" ADD CONSTRAINT "Deduction_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "DeductionItem"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
