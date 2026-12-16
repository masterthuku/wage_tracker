-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ActivityType" ADD VALUE 'DRIVER_TRUCK';
ALTER TYPE "ActivityType" ADD VALUE 'DRIVER_VAN';

-- AlterTable
ALTER TABLE "RateCard" ADD COLUMN     "truckDriverRate" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "vanDriverRate" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "WorkEntry" ADD COLUMN     "vehiclePlate" TEXT;

-- AlterTable
ALTER TABLE "WorkSite" ADD COLUMN     "truckDriverRate" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "vanDriverRate" INTEGER NOT NULL DEFAULT 0;
