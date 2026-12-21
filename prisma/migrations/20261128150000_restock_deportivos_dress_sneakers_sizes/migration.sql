-- Carga stock a las tallas 39-46 de los 5 modelos de "Deportivos Dress
-- Sneakers" en Cueros Wears Club: 39-43 x6, 44-46 x4. Se suma al
-- inventario que ya tuvieran esas tallas (no lo reemplaza).

CREATE TEMP TABLE _dds_restock (size TEXT, qty INT);
INSERT INTO _dds_restock (size, qty) VALUES
  ('39', 6), ('40', 6), ('41', 6), ('42', 6), ('43', 6),
  ('44', 4), ('45', 4), ('46', 4);

CREATE TEMP TABLE _dds_restock_items AS
SELECT ii.id AS item_id, r.qty
FROM "Product" p
JOIN "Collection" c ON p."collectionId" = c.id
JOIN _dds_restock r ON r.size = p.size
JOIN "InventoryItem" ii
  ON ii."productId" = p.id
  AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1)
WHERE c.name = 'Deportivos Dress Sneakers'
  AND p.active = true;

UPDATE "InventoryItem" ii
SET quantity = ii.quantity + ri.qty, "updatedAt" = now()
FROM _dds_restock_items ri
WHERE ii.id = ri.item_id;

INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, ri.item_id, 'RECEIVE', ri.qty, 'Recepción de mercancía nueva'
FROM _dds_restock_items ri;

DROP TABLE _dds_restock_items;
DROP TABLE _dds_restock;
