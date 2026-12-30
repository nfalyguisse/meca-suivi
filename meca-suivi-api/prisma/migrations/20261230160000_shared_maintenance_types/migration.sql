-- Types d'entretien communs à tous les garages. Les intervalles sont des ordres
-- de grandeur : chaque garage peut les adapter avec ses propres règles.
-- Sans durée en mois, un type ne déclenche pas de relance.
INSERT INTO "maintenance_types" ("code", "label", "default_interval_months", "default_interval_km")
VALUES
  ('OIL_CHANGE', 'Vidange', 12, 15000),
  ('GENERAL_SERVICE', 'Révision générale', 24, 30000),
  ('ROADWORTHINESS_TEST', 'Contrôle technique', 24, NULL),
  ('TIMING_BELT', 'Distribution', 72, 120000),
  ('BRAKES', 'Freins', NULL, 30000),
  ('TIRES', 'Pneus', NULL, 40000)
ON CONFLICT ("code") DO NOTHING;
