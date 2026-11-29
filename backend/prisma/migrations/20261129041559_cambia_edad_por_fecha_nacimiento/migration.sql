/*
  Warnings:

  - You are about to drop the column `edad` on the `animales` table. All the data in the column will be lost.
  - Added the required column `fecha_nacimiento_animal` to the `animales` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
-- Se agrega la columna nueva SIN "NOT NULL"
ALTER TABLE "animales" ADD COLUMN "fecha_nacimiento_animal" DATE;

-- A cada animal se le calcula la fecha a partir de su edad: hoy menos "edad" años
UPDATE "animales" SET "fecha_nacimiento_animal" = (CURRENT_DATE - make_interval(years => "edad"))::date;

-- La columna pasa a ser obligatoria
ALTER TABLE "animales" ALTER COLUMN "fecha_nacimiento_animal" SET NOT NULL;

-- Se borra la columna vieja
ALTER TABLE "animales" DROP COLUMN "edad";

