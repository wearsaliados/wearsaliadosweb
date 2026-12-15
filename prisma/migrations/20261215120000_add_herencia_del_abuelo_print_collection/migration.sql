-- Crea la colección "Herencia del Abuelo Print" con sus 5 modelos (Leo-pardo,
-- Gue-pardo, Vaca, Cebra, Bambi), tallas 35 a 39, con 1 unidad por talla en
-- Cueros Wears Club. Precio, costo y costo de fabricación se copian de un
-- producto activo representativo de la colección original "Herencia del
-- Abuelo".

INSERT INTO "Collection" (id, name)
SELECT gen_random_uuid()::text, 'Herencia del Abuelo Print'
WHERE NOT EXISTS (SELECT 1 FROM "Collection" WHERE name = 'Herencia del Abuelo Print');

-- Toma precio/costo/costo de fabricación de un producto activo representativo
-- de la colección original "Herencia del Abuelo".
CREATE TEMP TABLE _hdap_pricing AS
SELECT p.price, p.cost, p."manufacturingCost"
FROM "Product" p
JOIN "Collection" c ON p."collectionId" = c.id
WHERE c.name = 'Herencia del Abuelo'
  AND p.active = true
ORDER BY p."createdAt" ASC
LIMIT 1;

CREATE TEMP TABLE _hdap_new (
  sku TEXT,
  name TEXT,
  size TEXT
);

INSERT INTO _hdap_new (sku, name, size) VALUES
  ('COP001LEO35', 'Herencia del Abuelo Print Correa Leo-pardo — Talla 35', '35'),
  ('COP001LEO36', 'Herencia del Abuelo Print Correa Leo-pardo — Talla 36', '36'),
  ('COP001LEO37', 'Herencia del Abuelo Print Correa Leo-pardo — Talla 37', '37'),
  ('COP001LEO38', 'Herencia del Abuelo Print Correa Leo-pardo — Talla 38', '38'),
  ('COP001LEO39', 'Herencia del Abuelo Print Correa Leo-pardo — Talla 39', '39'),
  ('COP001GUE35', 'Herencia del Abuelo Print Correa Gue-pardo — Talla 35', '35'),
  ('COP001GUE36', 'Herencia del Abuelo Print Correa Gue-pardo — Talla 36', '36'),
  ('COP001GUE37', 'Herencia del Abuelo Print Correa Gue-pardo — Talla 37', '37'),
  ('COP001GUE38', 'Herencia del Abuelo Print Correa Gue-pardo — Talla 38', '38'),
  ('COP001GUE39', 'Herencia del Abuelo Print Correa Gue-pardo — Talla 39', '39'),
  ('COP001VAC35', 'Herencia del Abuelo Print Correa Vaca — Talla 35', '35'),
  ('COP001VAC36', 'Herencia del Abuelo Print Correa Vaca — Talla 36', '36'),
  ('COP001VAC37', 'Herencia del Abuelo Print Correa Vaca — Talla 37', '37'),
  ('COP001VAC38', 'Herencia del Abuelo Print Correa Vaca — Talla 38', '38'),
  ('COP001VAC39', 'Herencia del Abuelo Print Correa Vaca — Talla 39', '39'),
  ('COP001CEB35', 'Herencia del Abuelo Print Correa Cebra — Talla 35', '35'),
  ('COP001CEB36', 'Herencia del Abuelo Print Correa Cebra — Talla 36', '36'),
  ('COP001CEB37', 'Herencia del Abuelo Print Correa Cebra — Talla 37', '37'),
  ('COP001CEB38', 'Herencia del Abuelo Print Correa Cebra — Talla 38', '38'),
  ('COP001CEB39', 'Herencia del Abuelo Print Correa Cebra — Talla 39', '39'),
  ('COP001BAM35', 'Herencia del Abuelo Print Correa Bambi — Talla 35', '35'),
  ('COP001BAM36', 'Herencia del Abuelo Print Correa Bambi — Talla 36', '36'),
  ('COP001BAM37', 'Herencia del Abuelo Print Correa Bambi — Talla 37', '37'),
  ('COP001BAM38', 'Herencia del Abuelo Print Correa Bambi — Talla 38', '38'),
  ('COP001BAM39', 'Herencia del Abuelo Print Correa Bambi — Talla 39', '39');

-- Crea los productos que no existan todavía.
INSERT INTO "Product" (id, sku, barcode, name, size, price, cost, "manufacturingCost", "minStock", "collectionId", "updatedAt")
SELECT
  gen_random_uuid()::text, n.sku, n.sku, n.name, n.size,
  pr.price, pr.cost, pr."manufacturingCost", 2, c.id, now()
FROM _hdap_new n
CROSS JOIN (SELECT id FROM "Collection" WHERE name = 'Herencia del Abuelo Print') c
CROSS JOIN _hdap_pricing pr
WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.sku = n.sku);

-- Crea el ítem de inventario en Cueros Wears Club con 1 unidad (1 par por
-- talla).
INSERT INTO "InventoryItem" (id, "productId", "locationId", quantity, "acquisitionType", "unitCost", "updatedAt")
SELECT
  gen_random_uuid()::text, p.id,
  (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1),
  1, 'PURCHASE', p.cost, now()
FROM _hdap_new n
JOIN "Product" p ON p.sku = n.sku
WHERE NOT EXISTS (
  SELECT 1 FROM "InventoryItem" ii
  WHERE ii."productId" = p.id
    AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1)
);

-- Registra el movimiento de recepción de 1 unidad para cada ítem recién
-- creado con stock inicial.
INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, ii.id, 'RECEIVE', 1, 'Carga inicial de inventario'
FROM _hdap_new n
JOIN "Product" p ON p.sku = n.sku
JOIN "InventoryItem" ii
  ON ii."productId" = p.id
  AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1)
WHERE ii.quantity = 1
  AND NOT EXISTS (
    SELECT 1 FROM "InventoryMovement" im
    WHERE im."inventoryItemId" = ii.id AND im.type = 'RECEIVE'
  );

DROP TABLE _hdap_new;
DROP TABLE _hdap_pricing;
