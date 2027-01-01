-- Add MTN billing flag on lrs and archive_lrs (defaults to false for all existing rows)
ALTER TABLE "lrs" ADD COLUMN IF NOT EXISTS "is_mtn" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "archive_lrs" ADD COLUMN IF NOT EXISTS "is_mtn" BOOLEAN NOT NULL DEFAULT false;
