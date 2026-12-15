-- Agrega la talla 40 a cada modelo de la colección "Herencia del Abuelo
-- Print", con 1 unidad (1 par) en Cueros Wears Club, igual que las tallas
-- 35 a 39. El modelo, el prefijo de SKU, el precio, costo y costo de
-- fabricación se descubren a partir de los productos ya existentes de la
-- colección (no se hardcodean).

CREATE TEMP TABLE _hdap40_models AS
SELECT DISTINCT ON (regexp_replace(p.name, ' — Talla \d+$', ''))
  regexp_replace(p.name, ' — Talla \d+$', '') AS model,
  regexp_replace(p.sku, p.size || '$', '') AS sku_prefix,
  p.price,
  p.cost,
  p."manufacturingCost",
  p."minStock",
  p."collectionId"
FROM "Product" p
JOIN "Collection" c ON p."collectionId" = c.id
WHERE c.name = 'Herencia del Abuelo Print'
  AND p.active = true
  AND p.size IS NOT NULL
  AND p.size ~ '^\d+$'
  AND p.sku ~ (p.size || '$')
  AND p.name ~ (' — Talla ' || p.size || '$')
ORDER BY regexp_replace(p.name, ' — Talla \d+$', ''), p."createdAt" ASC;

CREATE TEMP TABLE _hdap40_new AS
SELECT
  m.model || ' — Talla 40' AS name,
  '40' AS size,
  m.sku_prefix || '40' AS sku,
  m.price, m.cost, m."manufacturingCost", m."minStock", m."collectionId"
FROM _hdap40_models m;

-- Crea los productos de talla 40 que no existan todavía.
INSERT INTO "Product" (id, sku, barcode, name, size, price, cost, "manufacturingCost", "minStock", "collectionId", "updatedAt")
SELECT gen_random_uuid()::text, n.sku, n.sku, n.name, n.size, n.price, n.cost, n."manufacturingCost", n."minStock", n."collectionId", now()
FROM _hdap40_new n
WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.sku = n.sku)
  AND NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.name = n.name);

-- Crea el ítem de inventario en Cueros Wears Club con 1 unidad (1 par).
INSERT INTO "InventoryItem" (id, "productId", "locationId", quantity, "acquisitionType", "unitCost", "updatedAt")
SELECT gen_random_uuid()::text, p.id,
  (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1),
  1, 'PURCHASE', p.cost, now()
FROM _hdap40_new n
JOIN "Product" p ON p.sku = n.sku
WHERE NOT EXISTS (
  SELECT 1 FROM "InventoryItem" ii
  WHERE ii."productId" = p.id
    AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1)
);

-- Registra el movimiento de recepción de 1 unidad, sin duplicar si se
-- vuelve a aplicar.
INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, ii.id, 'RECEIVE', 1, 'Carga inicial de inventario'
FROM _hdap40_new n
JOIN "Product" p ON p.sku = n.sku
JOIN "InventoryItem" ii
  ON ii."productId" = p.id
  AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1)
WHERE ii.quantity = 1
  AND NOT EXISTS (
    SELECT 1 FROM "InventoryMovement" im
    WHERE im."inventoryItemId" = ii.id AND im.type = 'RECEIVE'
  );

DROP TABLE _hdap40_new;
DROP TABLE _hdap40_models;
