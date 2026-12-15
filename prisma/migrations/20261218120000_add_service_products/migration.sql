-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "isService" BOOLEAN NOT NULL DEFAULT false;

-- Crea la colección "Servicios" y los dos servicios adicionales (sin
-- inventario): Grabado láser ($5) y Pinpineo ($10). Se venden en las cajas
-- como cualquier producto, pero nunca tienen InventoryItem ni descuentan
-- stock.

INSERT INTO "Collection" (id, name)
SELECT gen_random_uuid()::text, 'Servicios'
WHERE NOT EXISTS (SELECT 1 FROM "Collection" WHERE name = 'Servicios');

INSERT INTO "Product" (id, sku, name, size, price, cost, "manufacturingCost", "isService", "collectionId", "updatedAt")
SELECT gen_random_uuid()::text, 'SRV-LASER', 'Grabado láser', 'Única', 5, 0, 0, true,
  (SELECT id FROM "Collection" WHERE name = 'Servicios'), now()
WHERE NOT EXISTS (SELECT 1 FROM "Product" WHERE sku = 'SRV-LASER');

INSERT INTO "Product" (id, sku, name, size, price, cost, "manufacturingCost", "isService", "collectionId", "updatedAt")
SELECT gen_random_uuid()::text, 'SRV-PINPINEO', 'Pinpineo', 'Única', 10, 0, 0, true,
  (SELECT id FROM "Collection" WHERE name = 'Servicios'), now()
WHERE NOT EXISTS (SELECT 1 FROM "Product" WHERE sku = 'SRV-PINPINEO');
