-- Un client n'a qu'une fiche par garage, repérée par son email. Deux garages
-- peuvent avoir le même client : leurs fiches restent séparées.
CREATE UNIQUE INDEX "customers_garage_id_email_key" ON "customers"("garage_id", "email");

-- Inutile : le nouvel index commence par la même colonne
DROP INDEX "customers_garage_id_idx";
