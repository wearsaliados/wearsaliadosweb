-- Crea la colección "Timber" con sus 2 modelos (Kaky y Negro), tallas 34
-- a 39, 2 unidades cada una en Cueros Wears Club. Precio $85, costo $45,
-- costo de fabricación $30, stock mínimo 2.

INSERT INTO "Collection" (id, name)
SELECT gen_random_uuid()::text, 'Timber'
WHERE NOT EXISTS (SELECT 1 FROM "Collection" WHERE name = 'Timber');

CREATE TEMP TABLE _timber_new (
  sku TEXT,
  name TEXT,
  size TEXT,
  quantity INT
);

INSERT INTO _timber_new (sku, name, size, quantity) VALUES
  ('WR-TIMBER-KAKY-34', 'Timber Kaky — Talla 34', '34', 2),
  ('WR-TIMBER-KAKY-35', 'Timber Kaky — Talla 35', '35', 2),
  ('WR-TIMBER-KAKY-36', 'Timber Kaky — Talla 36', '36', 2),
  ('WR-TIMBER-KAKY-37', 'Timber Kaky — Talla 37', '37', 2),
  ('WR-TIMBER-KAKY-38', 'Timber Kaky — Talla 38', '38', 2),
  ('WR-TIMBER-KAKY-39', 'Timber Kaky — Talla 39', '39', 2),
  ('WR-TIMBER-NEGRO-34', 'Timber Negro — Talla 34', '34', 2),
  ('WR-TIMBER-NEGRO-35', 'Timber Negro — Talla 35', '35', 2),
  ('WR-TIMBER-NEGRO-36', 'Timber Negro — Talla 36', '36', 2),
  ('WR-TIMBER-NEGRO-37', 'Timber Negro — Talla 37', '37', 2),
  ('WR-TIMBER-NEGRO-38', 'Timber Negro — Talla 38', '38', 2),
  ('WR-TIMBER-NEGRO-39', 'Timber Negro — Talla 39', '39', 2);

INSERT INTO "Product" (id, sku, name, size, price, cost, "manufacturingCost", "minStock", "collectionId", "updatedAt")
SELECT
  gen_random_uuid()::text,
  n.sku,
  n.name,
  n.size,
  85,
  45,
  30,
  2,
  c.id,
  now()
FROM _timber_new n
CROSS JOIN (SELECT id FROM "Collection" WHERE name = 'Timber') c
WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.sku = n.sku);

INSERT INTO "InventoryItem" (id, "productId", "locationId", quantity, "acquisitionType", "unitCost", "updatedAt")
SELECT
  gen_random_uuid()::text,
  p.id,
  (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1),
  n.quantity,
  'PURCHASE',
  45,
  now()
FROM _timber_new n
JOIN "Product" p ON p.sku = n.sku
WHERE NOT EXISTS (
  SELECT 1 FROM "InventoryItem" ii
  WHERE ii."productId" = p.id
    AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1)
);

INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, ii.id, 'RECEIVE', ii.quantity, 'Recepción inicial de inventario'
FROM "InventoryItem" ii
JOIN "Product" p ON ii."productId" = p.id
JOIN _timber_new n ON n.sku = p.sku
WHERE ii.quantity > 0
  AND NOT EXISTS (SELECT 1 FROM "InventoryMovement" im WHERE im."inventoryItemId" = ii.id);

DROP TABLE _timber_new;
