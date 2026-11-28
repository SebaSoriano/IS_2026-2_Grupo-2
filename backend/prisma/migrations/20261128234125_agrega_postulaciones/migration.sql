-- CreateEnum
CREATE TYPE "CargoPostulacion" AS ENUM ('voluntario', 'veterinario');

-- CreateEnum
CREATE TYPE "EstadoPostulacion" AS ENUM ('pendiente', 'entrevista_agendada', 'aceptada', 'rechazada');

-- CreateTable
CREATE TABLE "postulaciones" (
    "id_postulacion" SERIAL NOT NULL,
    "fecha_postulacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" "EstadoPostulacion" NOT NULL DEFAULT 'pendiente',
    "cargo" "CargoPostulacion" NOT NULL,
    "rut_postulante" VARCHAR(12) NOT NULL,
    "nombre_postulante" VARCHAR(100) NOT NULL,
    "correo" VARCHAR(100) NOT NULL,
    "telefono" VARCHAR(15) NOT NULL,
    "fecha_nacimiento" TIMESTAMP(3) NOT NULL,
    "cv" VARCHAR(255),
    "motivacion" VARCHAR(500),
    "fecha_entrevista" TIMESTAMP(3),
    "fecha_resolucion" TIMESTAMP(3),

    CONSTRAINT "postulaciones_pkey" PRIMARY KEY ("id_postulacion")
);
