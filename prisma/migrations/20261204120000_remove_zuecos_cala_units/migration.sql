-- Elimina unidades del inventario de Cueros Wears Club para Zuecos Cala:
-- Beige: talla 38 x1, 40 x2, 41 x1, 42 x1, 43 x1, 44 x1
-- Verde, Borgoña y Negro: tallas 38 a 44, 1 unidad cada una
--
-- Se resta como un ajuste de inventario. Por seguridad, nunca deja una
-- existencia en negativo: si hay menos unidades de las pedidas, solo
-- resta lo que realmente hay (y lo deja así registrado en el movimiento).

CREATE TEMP TABLE _zuecos_remove (sku TEXT, qty INT);
INSERT INTO _zuecos_remove (sku, qty) VALUES
  ('ZU001BE38', 1), ('ZU001BE40', 2), ('ZU001BE41', 1), ('ZU001BE42', 1), ('ZU001BE43', 1), ('ZU001BE44', 1),
  ('ZU001VE38', 1), ('ZU001VE39', 1), ('ZU001VE40', 1), ('ZU001VE41', 1), ('ZU001VE42', 1), ('ZU001VE43', 1), ('ZU001VE44', 1),
  ('ZU001BO38', 1), ('ZU001BO39', 1), ('ZU001BO40', 1), ('ZU001BO41', 1), ('ZU001BO42', 1), ('ZU001BO43', 1), ('ZU001BO44', 1),
  ('ZU001NE38', 1), ('ZU001NE39', 1), ('ZU001NE40', 1), ('ZU001NE41', 1), ('ZU001NE42', 1), ('ZU001NE43', 1), ('ZU001NE44', 1);

CREATE TEMP TABLE _zuecos_remove_items AS
SELECT ii.id AS item_id, LEAST(r.qty, ii.quantity) AS actual_qty
FROM _zuecos_remove r
JOIN "Product" p ON p.sku = r.sku
JOIN "InventoryItem" ii
  ON ii."productId" = p.id
  AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1);

UPDATE "InventoryItem" ii
SET quantity = ii.quantity - ri.actual_qty, "updatedAt" = now()
FROM _zuecos_remove_items ri
WHERE ii.id = ri.item_id
  AND ri.actual_qty > 0;

INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, ri.item_id, 'ADJUSTMENT', -ri.actual_qty, 'Ajuste de inventario'
FROM _zuecos_remove_items ri
WHERE ri.actual_qty > 0;

DROP TABLE _zuecos_remove_items;
DROP TABLE _zuecos_remove;
