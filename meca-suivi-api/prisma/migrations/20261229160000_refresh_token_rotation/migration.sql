-- Renouvellement des refresh tokens : chaque token ne sert qu'une fois, et ceux
-- d'une même connexion forment une famille, révoquée en entier en cas de vol.
-- Colonnes obligatoires sans valeur par défaut : aucun token n'existe encore.
ALTER TABLE "refresh_tokens" ADD COLUMN "family_expires_at" TIMESTAMPTZ(3) NOT NULL,
ADD COLUMN "family_id" TEXT NOT NULL,
ADD COLUMN "used_at" TIMESTAMPTZ(3);

CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");
