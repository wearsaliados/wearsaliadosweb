-- Carga 1 unidad de Zuecos Cala Beige — Talla 35 (SKU ZU001BE35), que ya
-- existía en el catálogo con 0 unidades en Fábrica (lista para
-- reposición), como el resto de las tallas 35-37 de esta colección.

UPDATE "InventoryItem" ii
SET quantity = ii.quantity + 1, "updatedAt" = now()
FROM "Product" p
WHERE ii."productId" = p.id
  AND p.sku = 'ZU001BE35'
  AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-factory' OR name = 'Fábrica (lista para reposición)' LIMIT 1);

INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, ii.id, 'RECEIVE', 1, 'Recepción de reposición'
FROM "InventoryItem" ii
JOIN "Product" p ON ii."productId" = p.id
WHERE p.sku = 'ZU001BE35'
  AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-factory' OR name = 'Fábrica (lista para reposición)' LIMIT 1);
