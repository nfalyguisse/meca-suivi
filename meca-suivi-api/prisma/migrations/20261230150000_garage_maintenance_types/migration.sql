-- Un type sans garage est commun à tous, sinon il est propre à son garage
-- AlterTable
ALTER TABLE "maintenance_types" ADD COLUMN     "garage_id" UUID,
ALTER COLUMN "code" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_types_garage_id_label_key" ON "maintenance_types"("garage_id", "label");

-- AddForeignKey
ALTER TABLE "maintenance_types" ADD CONSTRAINT "maintenance_types_garage_id_fkey" FOREIGN KEY ("garage_id") REFERENCES "garages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seuls les types communs ont un code
ALTER TABLE "maintenance_types" ADD CONSTRAINT "maintenance_types_code_check" CHECK (("garage_id" IS NULL) = ("code" IS NOT NULL));
