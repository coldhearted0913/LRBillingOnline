CREATE TABLE IF NOT EXISTS "location_suggestions" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL DEFAULT 'chintamani',
    "field_type" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "location_suggestions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "location_suggestions_company_id_field_type_value_key"
  ON "location_suggestions"("company_id", "field_type", "value");
CREATE INDEX IF NOT EXISTS "location_suggestions_company_id_field_type_idx"
  ON "location_suggestions"("company_id", "field_type");

ALTER TABLE "location_suggestions"
  ADD CONSTRAINT "location_suggestions_company_id_fkey"
  FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
