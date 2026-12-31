-- Les intervalles d'un type propre à un garage se règlent uniquement dans sa
-- règle. Ceux déjà saisis sur le type y sont déplacés, sauf si une règle existe :
-- c'est elle qui s'appliquait.
INSERT INTO "maintenance_rules" ("garage_id", "maintenance_type_id", "interval_months", "interval_km")
SELECT "garage_id", "id", "default_interval_months", "default_interval_km"
FROM "maintenance_types"
WHERE "garage_id" IS NOT NULL
  AND num_nonnulls("default_interval_months", "default_interval_km") > 0
ON CONFLICT ("garage_id", "maintenance_type_id") DO NOTHING;

UPDATE "maintenance_types"
SET "default_interval_months" = NULL, "default_interval_km" = NULL
WHERE "garage_id" IS NOT NULL;

ALTER TABLE "maintenance_types" ADD CONSTRAINT "maintenance_types_default_interval_check"
    CHECK ("garage_id" IS NULL OR num_nonnulls("default_interval_months", "default_interval_km") = 0);
