-- 1) Renombra el punto físico principal a "Cueros Wears Club".
-- 2) Transfiere todo el inventario de Fábrica (lista para reposición) a ese
--    punto físico, dejando Fábrica en 0.
-- 3) Vacía el inventario de la Tienda en línea (Cueroswears.com): deja de
--    llevarse un inventario aparte para ese canal — queda disponible para
--    seguir eligiéndose al registrar una venta, pero el código ahora
--    descuenta esas ventas del inventario del punto físico.

UPDATE "Location"
SET name = 'Cueros Wears Club'
WHERE id = 'loc-store-1' OR name = 'Punto físico principal';

-- Inventario de Fábrica con existencias, para mover a Cueros Wears Club.
CREATE TEMP TABLE _factory_stock AS
SELECT ii.id AS factory_item_id, ii."productId", ii.quantity, ii."unitCost"
FROM "InventoryItem" ii
WHERE ii."locationId" = (
  SELECT id FROM "Location"
  WHERE id = 'loc-factory' OR name = 'Fábrica (lista para reposición)'
  LIMIT 1
)
AND ii.quantity > 0;

-- Crea o incrementa el ítem correspondiente en Cueros Wears Club.
INSERT INTO "InventoryItem" (id, "productId", "locationId", quantity, "acquisitionType", "unitCost", "updatedAt")
SELECT
  gen_random_uuid()::text,
  fs."productId",
  (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1),
  fs.quantity,
  'PURCHASE',
  fs."unitCost",
  now()
FROM _factory_stock fs
ON CONFLICT ("productId", "locationId")
DO UPDATE SET quantity = "InventoryItem".quantity + EXCLUDED.quantity, "updatedAt" = now();

-- Deja constancia del movimiento de salida en Fábrica...
INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, fs.factory_item_id, 'TRANSFER_OUT', -fs.quantity, 'Entregado a Cueros Wears Club'
FROM _factory_stock fs;

-- ...y de entrada en Cueros Wears Club.
INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, ii.id, 'TRANSFER_IN', fs.quantity, 'Recibido de Fábrica (lista para reposición)'
FROM _factory_stock fs
JOIN "InventoryItem" ii
  ON ii."productId" = fs."productId"
  AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1);

-- Fábrica queda en 0.
UPDATE "InventoryItem" ii
SET quantity = 0, "updatedAt" = now()
FROM _factory_stock fs
WHERE ii.id = fs.factory_item_id;

DROP TABLE _factory_stock;

-- Inventario de la Tienda en línea con existencias, a vaciar.
CREATE TEMP TABLE _web_stock AS
SELECT ii.id AS web_item_id, ii.quantity
FROM "InventoryItem" ii
WHERE ii."locationId" = (
  SELECT id FROM "Location"
  WHERE id = 'loc-web' OR name = 'Tienda en línea (Cueroswears.com)'
  LIMIT 1
)
AND ii.quantity > 0;

INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT
  gen_random_uuid()::text,
  ws.web_item_id,
  'ADJUSTMENT',
  -ws.quantity,
  'Se deja de llevar inventario aparte para la tienda en línea; sus ventas ahora se descuentan de Cueros Wears Club'
FROM _web_stock ws;

UPDATE "InventoryItem" ii
SET quantity = 0, "updatedAt" = now()
FROM _web_stock ws
WHERE ii.id = ws.web_item_id;

DROP TABLE _web_stock;
