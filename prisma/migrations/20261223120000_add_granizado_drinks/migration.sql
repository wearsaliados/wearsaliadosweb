-- AlterEnum
ALTER TYPE "GranizadoCategory" ADD VALUE 'BEBIDA';

-- CreateTable
CREATE TABLE "GranizadoDrink" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "minStock" INTEGER NOT NULL DEFAULT 6,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GranizadoDrink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GranizadoDrinkMovement" (
    "id" TEXT NOT NULL,
    "drinkId" TEXT NOT NULL,
    "type" "MovementType" NOT NULL,
    "quantityDelta" INTEGER NOT NULL,
    "note" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GranizadoDrinkMovement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GranizadoDrink_name_key" ON "GranizadoDrink"("name");

-- CreateIndex
CREATE INDEX "GranizadoDrinkMovement_drinkId_idx" ON "GranizadoDrinkMovement"("drinkId");

-- AddForeignKey
ALTER TABLE "GranizadoDrinkMovement" ADD CONSTRAINT "GranizadoDrinkMovement_drinkId_fkey" FOREIGN KEY ("drinkId") REFERENCES "GranizadoDrink"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Carga las bebidas Polar que ya están en exhibición, con su existencia
-- actual, y deja un movimiento de "Entrada" inicial para que quede en el
-- historial.
INSERT INTO "GranizadoDrink" (id, name, price, quantity, "updatedAt")
SELECT gen_random_uuid()::text, 'Lipton 500ml', 3, 24, now()
WHERE NOT EXISTS (SELECT 1 FROM "GranizadoDrink" WHERE name = 'Lipton 500ml');

INSERT INTO "GranizadoDrink" (id, name, price, quantity, "updatedAt")
SELECT gen_random_uuid()::text, 'Agua Minalba 600ml', 2, 24, now()
WHERE NOT EXISTS (SELECT 1 FROM "GranizadoDrink" WHERE name = 'Agua Minalba 600ml');

INSERT INTO "GranizadoDrink" (id, name, price, quantity, "updatedAt")
SELECT gen_random_uuid()::text, 'Gatorade 500ml', 3, 24, now()
WHERE NOT EXISTS (SELECT 1 FROM "GranizadoDrink" WHERE name = 'Gatorade 500ml');

INSERT INTO "GranizadoDrink" (id, name, price, quantity, "updatedAt")
SELECT gen_random_uuid()::text, 'Minalba Sparkling', 3, 36, now()
WHERE NOT EXISTS (SELECT 1 FROM "GranizadoDrink" WHERE name = 'Minalba Sparkling');

INSERT INTO "GranizadoDrinkMovement" (id, "drinkId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, d.id, 'RECEIVE', d.quantity, 'Existencia inicial'
FROM "GranizadoDrink" d
WHERE d.name IN ('Lipton 500ml', 'Agua Minalba 600ml', 'Gatorade 500ml', 'Minalba Sparkling')
  AND NOT EXISTS (SELECT 1 FROM "GranizadoDrinkMovement" m WHERE m."drinkId" = d.id);
