-- Crea la colección "Llaveros Wears" con sus 2 modelos (Cartera mini y
-- Clásico), cada uno con su inventario inicial en Cueros Wears Club.
-- Cartera mini: venta $15, costo $10, fabricación $5, 8 unidades.
-- Clásico: venta $5, costo $3, fabricación $2, 15 unidades.

INSERT INTO "Collection" (id, name)
SELECT gen_random_uuid()::text, 'Llaveros Wears'
WHERE NOT EXISTS (SELECT 1 FROM "Collection" WHERE name = 'Llaveros Wears');

CREATE TEMP TABLE _llaveros_new (
  sku TEXT,
  name TEXT,
  price DOUBLE PRECISION,
  cost DOUBLE PRECISION,
  manufacturing_cost DOUBLE PRECISION,
  quantity INT
);

INSERT INTO _llaveros_new (sku, name, price, cost, manufacturing_cost, quantity) VALUES
  ('WR-LLAVERO-CARTERAMINI', 'Llavero Cartera mini', 15, 10, 5, 8),
  ('WR-LLAVERO-CLASICO', 'Llavero Clásico', 5, 3, 2, 15);

INSERT INTO "Product" (id, sku, name, price, cost, "manufacturingCost", "minStock", "collectionId", "updatedAt")
SELECT
  gen_random_uuid()::text,
  n.sku,
  n.name,
  n.price,
  n.cost,
  n.manufacturing_cost,
  2,
  c.id,
  now()
FROM _llaveros_new n
CROSS JOIN (SELECT id FROM "Collection" WHERE name = 'Llaveros Wears') c
WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.sku = n.sku);

INSERT INTO "InventoryItem" (id, "productId", "locationId", quantity, "acquisitionType", "unitCost", "updatedAt")
SELECT
  gen_random_uuid()::text,
  p.id,
  (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1),
  n.quantity,
  'PURCHASE',
  n.cost,
  now()
FROM _llaveros_new n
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
JOIN _llaveros_new n ON n.sku = p.sku
WHERE ii.quantity > 0
  AND NOT EXISTS (SELECT 1 FROM "InventoryMovement" im WHERE im."inventoryItemId" = ii.id);

DROP TABLE _llaveros_new;
