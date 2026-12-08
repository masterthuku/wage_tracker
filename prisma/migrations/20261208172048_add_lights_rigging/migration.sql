-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ActivityType" ADD VALUE 'LIGHTS_RIGGING';
ALTER TYPE "ActivityType" ADD VALUE 'G25';
ALTER TYPE "ActivityType" ADD VALUE 'STRUCTURE';
ALTER TYPE "ActivityType" ADD VALUE 'SOUND_SETUP';
ALTER TYPE "ActivityType" ADD VALUE 'SCREEN_SETUP';
