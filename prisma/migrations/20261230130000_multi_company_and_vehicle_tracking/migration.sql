-- CreateTable: companies
CREATE TABLE IF NOT EXISTS "companies" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lr_prefix" TEXT NOT NULL DEFAULT 'MT/25-26/',
    "theme_color" TEXT NOT NULL DEFAULT 'blue',
    "eway_bill" TEXT,
    "pan" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "companies_code_key" ON "companies"("code");

-- Seed default companies before adding foreign keys so existing rows attach cleanly to Mangesh
INSERT INTO "companies" ("id", "code", "name", "lr_prefix", "theme_color", "eway_bill", "pan", "updated_at")
VALUES
  ('mangesh', 'MANGESH', 'Mangesh Transport', 'MT/25-26/', 'blue', '27AUBPJ7471R1ZW', 'AUBPJ7471R', CURRENT_TIMESTAMP),
  ('chintamani', 'CHINTAMANI', 'Chintamani Transport', 'CT/', 'orange', NULL, NULL, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- AlterTable: lrs
ALTER TABLE "lrs" ADD COLUMN IF NOT EXISTS "company_id" TEXT NOT NULL DEFAULT 'mangesh';
ALTER TABLE "lrs" ADD COLUMN IF NOT EXISTS "advance" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "lrs" ADD COLUMN IF NOT EXISTS "diesel" DOUBLE PRECISION DEFAULT 0;
DROP INDEX IF EXISTS "lrs_lr_no_key";
CREATE UNIQUE INDEX IF NOT EXISTS "lrs_company_id_lr_no_key" ON "lrs"("company_id", "lr_no");
CREATE INDEX IF NOT EXISTS "lrs_company_id_idx" ON "lrs"("company_id");

-- AlterTable: archive_lrs
ALTER TABLE "archive_lrs" ADD COLUMN IF NOT EXISTS "company_id" TEXT NOT NULL DEFAULT 'mangesh';
ALTER TABLE "archive_lrs" ADD COLUMN IF NOT EXISTS "advance" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "archive_lrs" ADD COLUMN IF NOT EXISTS "diesel" DOUBLE PRECISION DEFAULT 0;
CREATE INDEX IF NOT EXISTS "archive_lrs_company_id_idx" ON "archive_lrs"("company_id");

-- AlterTable: users
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "company_id" TEXT NOT NULL DEFAULT 'mangesh';
CREATE INDEX IF NOT EXISTS "users_company_id_idx" ON "users"("company_id");

-- AlterTable: vehicles
ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "company_id" TEXT NOT NULL DEFAULT 'mangesh';
DROP INDEX IF EXISTS "vehicles_vehicle_number_vehicle_type_key";
CREATE UNIQUE INDEX IF NOT EXISTS "vehicles_company_id_vehicle_number_vehicle_type_key" ON "vehicles"("company_id", "vehicle_number", "vehicle_type");
CREATE INDEX IF NOT EXISTS "vehicles_company_id_idx" ON "vehicles"("company_id");

-- AlterTable: goods_descriptions
ALTER TABLE "goods_descriptions" ADD COLUMN IF NOT EXISTS "company_id" TEXT NOT NULL DEFAULT 'mangesh';
DROP INDEX IF EXISTS "goods_descriptions_description_key";
CREATE UNIQUE INDEX IF NOT EXISTS "goods_descriptions_company_id_description_key" ON "goods_descriptions"("company_id", "description");
CREATE INDEX IF NOT EXISTS "goods_descriptions_company_id_idx" ON "goods_descriptions"("company_id");

-- AlterTable: drivers
ALTER TABLE "drivers" ADD COLUMN IF NOT EXISTS "company_id" TEXT NOT NULL DEFAULT 'mangesh';
DROP INDEX IF EXISTS "drivers_name_phone_number_key";
CREATE UNIQUE INDEX IF NOT EXISTS "drivers_company_id_name_phone_number_key" ON "drivers"("company_id", "name", "phone_number");
CREATE INDEX IF NOT EXISTS "drivers_company_id_idx" ON "drivers"("company_id");

-- Migrate legacy default profit_rate_configs row to mangesh id
UPDATE "profit_rate_configs" SET "id" = 'mangesh' WHERE "id" = 'default';

-- CreateTable: vehicle_payment_entries
CREATE TABLE IF NOT EXISTS "vehicle_payment_entries" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL DEFAULT 'mangesh',
    "vehicle_number" TEXT NOT NULL,
    "vehicle_type" TEXT,
    "driver_name" TEXT,
    "entry_date" TEXT NOT NULL,
    "entry_type" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "litres" DOUBLE PRECISION,
    "rate_per_litre" DOUBLE PRECISION,
    "pump_name" TEXT,
    "payment_mode" TEXT,
    "lr_no" TEXT,
    "notes" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_payment_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "vehicle_payment_entries_company_id_idx" ON "vehicle_payment_entries"("company_id");
CREATE INDEX IF NOT EXISTS "vehicle_payment_entries_company_id_vehicle_number_idx" ON "vehicle_payment_entries"("company_id", "vehicle_number");
CREATE INDEX IF NOT EXISTS "vehicle_payment_entries_company_id_entry_date_idx" ON "vehicle_payment_entries"("company_id", "entry_date");
CREATE INDEX IF NOT EXISTS "vehicle_payment_entries_entry_type_idx" ON "vehicle_payment_entries"("entry_type");

-- Foreign Keys
ALTER TABLE "lrs" ADD CONSTRAINT "lrs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "archive_lrs" ADD CONSTRAINT "archive_lrs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "users" ADD CONSTRAINT "users_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "goods_descriptions" ADD CONSTRAINT "goods_descriptions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicle_payment_entries" ADD CONSTRAINT "vehicle_payment_entries_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
