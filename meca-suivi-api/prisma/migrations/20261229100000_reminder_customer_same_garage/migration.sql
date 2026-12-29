-- Une relance ne peut viser qu'un client du même garage
-- DropForeignKey
ALTER TABLE "reminders" DROP CONSTRAINT "reminders_customer_id_fkey";

-- CreateIndex
CREATE UNIQUE INDEX "customers_id_garage_id_key" ON "customers"("id", "garage_id");

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_customer_id_garage_id_fkey" FOREIGN KEY ("customer_id", "garage_id") REFERENCES "customers"("id", "garage_id") ON DELETE CASCADE ON UPDATE CASCADE;

