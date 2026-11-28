-- Crea la colección "Carteras DS" con sus 5 colores, 12 unidades cada uno
-- en Cueros Wears Club. Talla Única. Precio $40, costo $27, costo de
-- fabricación $17, stock mínimo 2.

INSERT INTO "Collection" (id, name)
SELECT gen_random_uuid()::text, 'Carteras DS'
WHERE NOT EXISTS (SELECT 1 FROM "Collection" WHERE name = 'Carteras DS');

CREATE TEMP TABLE _carteras_ds_new (
  sku TEXT,
  name TEXT,
  quantity INT
);

INSERT INTO _carteras_ds_new (sku, name, quantity) VALUES
  ('WR-CDS-CARTERA-ESPARTANO-AZUL-DS-UNICA', 'Cartera espartano azul DS', 12),
  ('WR-CDS-CARTERA-ESPARTANO-NEGRO-DS-UNICA', 'Cartera espartano negro DS', 12),
  ('WR-CDS-CARTERA-HANTON-MIEL-DS-UNICA', 'Cartera Hanton miel DS', 12),
  ('WR-CDS-CARTERA-DALLAS-REAL-DS-UNICA', 'Cartera Dallas real DS', 12),
  ('WR-CDS-CARTERA-GITANO-VERDE-DS-UNICA', 'Cartera Gitano verde DS', 12);

INSERT INTO "Product" (id, sku, name, size, price, cost, "manufacturingCost", "minStock", "collectionId", "updatedAt")
SELECT
  gen_random_uuid()::text,
  n.sku,
  n.name,
  'Única',
  40,
  27,
  17,
  2,
  c.id,
  now()
FROM _carteras_ds_new n
CROSS JOIN (SELECT id FROM "Collection" WHERE name = 'Carteras DS') c
WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.sku = n.sku);

INSERT INTO "InventoryItem" (id, "productId", "locationId", quantity, "acquisitionType", "unitCost", "updatedAt")
SELECT
  gen_random_uuid()::text,
  p.id,
  (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1),
  n.quantity,
  'PURCHASE',
  27,
  now()
FROM _carteras_ds_new n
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
JOIN _carteras_ds_new n ON n.sku = p.sku
WHERE ii.quantity > 0
  AND NOT EXISTS (SELECT 1 FROM "InventoryMovement" im WHERE im."inventoryItemId" = ii.id);

DROP TABLE _carteras_ds_new;
