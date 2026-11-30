-- AlterEnum
ALTER TYPE "TipoMovimiento" ADD VALUE 'baja';

-- AlterTable
ALTER TABLE "Insumo" ADD COLUMN "dado_de_baja_en" TIMESTAMP(3);

-- DropForeignKey
ALTER TABLE "movimiento_insumo" DROP CONSTRAINT "movimiento_insumo_id_insumo_fkey";

-- AddForeignKey
ALTER TABLE "movimiento_insumo" ADD CONSTRAINT "movimiento_insumo_id_insumo_fkey" FOREIGN KEY ("id_insumo") REFERENCES "Insumo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
