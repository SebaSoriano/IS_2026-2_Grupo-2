CREATE TABLE "marca" (
    "id_marca" SERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,

    CONSTRAINT "marca_pkey" PRIMARY KEY ("id_marca")
);

CREATE UNIQUE INDEX "marca_nombre_key" ON "marca"("nombre");

INSERT INTO "marca" ("nombre")
SELECT DISTINCT ON (lower(trim("marca"))) trim("marca")
FROM "Insumo"
WHERE "marca" IS NOT NULL AND trim("marca") <> ''
ORDER BY lower(trim("marca")), trim("marca");
