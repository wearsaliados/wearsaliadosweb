-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "isOnlineSale" BOOLEAN NOT NULL DEFAULT false;

-- Las ventas históricas que tenían como ubicación la tienda en línea pasan
-- al punto físico (de donde realmente se descontaba el stock), marcadas
-- como venta en línea para no perder ese dato en los reportes.
UPDATE "Sale"
SET "isOnlineSale" = true,
    "locationId" = (
      SELECT "id" FROM "Location" WHERE "type" = 'STORE' ORDER BY "createdAt" ASC LIMIT 1
    )
WHERE "locationId" IN (SELECT "id" FROM "Location" WHERE "type" = 'WEB');

-- El inventario de la tienda en línea ya no se usa (las ventas "en línea"
-- descuentan del punto físico desde hace tiempo) — se elimina junto con su
-- historial de movimientos y la ubicación misma.
DELETE FROM "InventoryMovement"
WHERE "inventoryItemId" IN (
  SELECT ii."id" FROM "InventoryItem" ii
  JOIN "Location" l ON l."id" = ii."locationId"
  WHERE l."type" = 'WEB'
);

DELETE FROM "InventoryItem"
WHERE "locationId" IN (SELECT "id" FROM "Location" WHERE "type" = 'WEB');

DELETE FROM "Location" WHERE "type" = 'WEB';
