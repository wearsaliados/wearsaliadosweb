-- Deja cada modelo de "Herencia del Abuelo Print" con 14 pares en Cueros
-- Wears Club, distribuidos así: talla 35 x3, 36 x3, 37 x3, 38 x2, 39 x2,
-- 40 x1. Ajusta la cantidad existente (no la suma) y registra el
-- movimiento del ajuste correspondiente.

CREATE TEMP TABLE _hdap_targets (size TEXT, qty INT);
INSERT INTO _hdap_targets (size, qty) VALUES
  ('35', 3), ('36', 3), ('37', 3), ('38', 2), ('39', 2), ('40', 1);

CREATE TEMP TABLE _hdap_adjust AS
SELECT ii.id AS item_id, (t.qty - ii.quantity) AS delta
FROM "Product" p
JOIN "Collection" c ON p."collectionId" = c.id
JOIN _hdap_targets t ON t.size = p.size
JOIN "InventoryItem" ii
  ON ii."productId" = p.id
  AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1)
WHERE c.name = 'Herencia del Abuelo Print';

UPDATE "InventoryItem" ii
SET quantity = ii.quantity + a.delta, "updatedAt" = now()
FROM _hdap_adjust a
WHERE ii.id = a.item_id
  AND a.delta <> 0;

INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, a.item_id, 'ADJUSTMENT', a.delta, 'Ajuste de inventario'
FROM _hdap_adjust a
WHERE a.delta <> 0;

DROP TABLE _hdap_adjust;
DROP TABLE _hdap_targets;
