-- Crea la colección "Por fabricar" con 3 servicios de fabricación por
-- encargo, sin inventario (se venden en las cajas pero nunca descuentan
-- ni requieren stock): Fabricación 1 ($10), Fabricación 2 ($20) y
-- Fabricación 3 ($50).

INSERT INTO "Collection" (id, name)
SELECT gen_random_uuid()::text, 'Por fabricar'
WHERE NOT EXISTS (SELECT 1 FROM "Collection" WHERE name = 'Por fabricar');

INSERT INTO "Product" (id, sku, name, size, price, cost, "manufacturingCost", "isService", "collectionId", "updatedAt")
SELECT gen_random_uuid()::text, 'FAB-1', 'Fabricación 1', 'Única', 10, 0, 0, true,
  (SELECT id FROM "Collection" WHERE name = 'Por fabricar'), now()
WHERE NOT EXISTS (SELECT 1 FROM "Product" WHERE sku = 'FAB-1');

INSERT INTO "Product" (id, sku, name, size, price, cost, "manufacturingCost", "isService", "collectionId", "updatedAt")
SELECT gen_random_uuid()::text, 'FAB-2', 'Fabricación 2', 'Única', 20, 0, 0, true,
  (SELECT id FROM "Collection" WHERE name = 'Por fabricar'), now()
WHERE NOT EXISTS (SELECT 1 FROM "Product" WHERE sku = 'FAB-2');

INSERT INTO "Product" (id, sku, name, size, price, cost, "manufacturingCost", "isService", "collectionId", "updatedAt")
SELECT gen_random_uuid()::text, 'FAB-3', 'Fabricación 3', 'Única', 50, 0, 0, true,
  (SELECT id FROM "Collection" WHERE name = 'Por fabricar'), now()
WHERE NOT EXISTS (SELECT 1 FROM "Product" WHERE sku = 'FAB-3');
