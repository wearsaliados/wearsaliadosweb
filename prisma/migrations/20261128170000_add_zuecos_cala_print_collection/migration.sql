-- Crea la colección "Zuecos Cala Print" con sus 5 modelos (Leo-pardo,
-- Gue-pardo, Vaca, Cebra, Bambi), tallas 35 a 40, todas en 0 unidades.
-- Precio $80, costo $45, costo de fabricación $27.

INSERT INTO "Collection" (id, name)
SELECT gen_random_uuid()::text, 'Zuecos Cala Print'
WHERE NOT EXISTS (SELECT 1 FROM "Collection" WHERE name = 'Zuecos Cala Print');

CREATE TEMP TABLE _zcp_new (
  sku TEXT,
  name TEXT,
  size TEXT
);

INSERT INTO _zcp_new (sku, name, size) VALUES
  ('ZU001LEO35', 'Zuecos Cala Print Leo-pardo — Talla 35', '35'),
  ('ZU001LEO36', 'Zuecos Cala Print Leo-pardo — Talla 36', '36'),
  ('ZU001LEO37', 'Zuecos Cala Print Leo-pardo — Talla 37', '37'),
  ('ZU001LEO38', 'Zuecos Cala Print Leo-pardo — Talla 38', '38'),
  ('ZU001LEO39', 'Zuecos Cala Print Leo-pardo — Talla 39', '39'),
  ('ZU001LEO40', 'Zuecos Cala Print Leo-pardo — Talla 40', '40'),
  ('ZU001GUE35', 'Zuecos Cala Print Gue-pardo — Talla 35', '35'),
  ('ZU001GUE36', 'Zuecos Cala Print Gue-pardo — Talla 36', '36'),
  ('ZU001GUE37', 'Zuecos Cala Print Gue-pardo — Talla 37', '37'),
  ('ZU001GUE38', 'Zuecos Cala Print Gue-pardo — Talla 38', '38'),
  ('ZU001GUE39', 'Zuecos Cala Print Gue-pardo — Talla 39', '39'),
  ('ZU001GUE40', 'Zuecos Cala Print Gue-pardo — Talla 40', '40'),
  ('ZU001VAC35', 'Zuecos Cala Print Vaca — Talla 35', '35'),
  ('ZU001VAC36', 'Zuecos Cala Print Vaca — Talla 36', '36'),
  ('ZU001VAC37', 'Zuecos Cala Print Vaca — Talla 37', '37'),
  ('ZU001VAC38', 'Zuecos Cala Print Vaca — Talla 38', '38'),
  ('ZU001VAC39', 'Zuecos Cala Print Vaca — Talla 39', '39'),
  ('ZU001VAC40', 'Zuecos Cala Print Vaca — Talla 40', '40'),
  ('ZU001CEB35', 'Zuecos Cala Print Cebra — Talla 35', '35'),
  ('ZU001CEB36', 'Zuecos Cala Print Cebra — Talla 36', '36'),
  ('ZU001CEB37', 'Zuecos Cala Print Cebra — Talla 37', '37'),
  ('ZU001CEB38', 'Zuecos Cala Print Cebra — Talla 38', '38'),
  ('ZU001CEB39', 'Zuecos Cala Print Cebra — Talla 39', '39'),
  ('ZU001CEB40', 'Zuecos Cala Print Cebra — Talla 40', '40'),
  ('ZU001BAM35', 'Zuecos Cala Print Bambi — Talla 35', '35'),
  ('ZU001BAM36', 'Zuecos Cala Print Bambi — Talla 36', '36'),
  ('ZU001BAM37', 'Zuecos Cala Print Bambi — Talla 37', '37'),
  ('ZU001BAM38', 'Zuecos Cala Print Bambi — Talla 38', '38'),
  ('ZU001BAM39', 'Zuecos Cala Print Bambi — Talla 39', '39'),
  ('ZU001BAM40', 'Zuecos Cala Print Bambi — Talla 40', '40');

-- Crea los productos que no existan todavía.
INSERT INTO "Product" (id, sku, barcode, name, size, price, cost, "manufacturingCost", "minStock", "collectionId", "updatedAt")
SELECT
  gen_random_uuid()::text, n.sku, n.sku, n.name, n.size, 80, 45, 27, 2, c.id, now()
FROM _zcp_new n
CROSS JOIN (SELECT id FROM "Collection" WHERE name = 'Zuecos Cala Print') c
WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.sku = n.sku);

-- Crea el ítem de inventario en Cueros Wears Club con 0 unidades, para
-- que quede visible ahí aunque todavía no tenga stock.
INSERT INTO "InventoryItem" (id, "productId", "locationId", quantity, "acquisitionType", "unitCost", "updatedAt")
SELECT
  gen_random_uuid()::text, p.id,
  (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1),
  0, 'PURCHASE', 45, now()
FROM _zcp_new n
JOIN "Product" p ON p.sku = n.sku
WHERE NOT EXISTS (
  SELECT 1 FROM "InventoryItem" ii
  WHERE ii."productId" = p.id
    AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1)
);

DROP TABLE _zcp_new;
