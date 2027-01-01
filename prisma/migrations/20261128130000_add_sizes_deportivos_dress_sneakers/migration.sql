-- Agrega las tallas 39 a 46 (0 unidades) a cada modelo activo de la
-- colección "Deportivos Dress Sneakers" que no las tenga todavía, sin
-- tocar el inventario que ya tienen en las tallas existentes.
--
-- Por cada modelo (agrupado por el nombre sin la talla), se toma un
-- producto existente como referencia para copiar su precio, costo, costo
-- de fabricación, stock mínimo y el patrón de su SKU — así las tallas
-- nuevas quedan exactamente igual de configuradas que las que ya existen.
-- Solo se usan como referencia los productos cuyo SKU y nombre siguen el
-- patrón esperado (terminan en "-<talla>" y "— Talla <talla>"), para no
-- generar SKU mal formados a partir de algún producto cargado distinto.

CREATE TEMP TABLE _dds_models AS
SELECT DISTINCT ON (regexp_replace(p.name, ' — Talla \d+$', ''))
  regexp_replace(p.name, ' — Talla \d+$', '') AS model,
  regexp_replace(p.sku, '-' || p.size || '$', '') AS sku_prefix,
  p.price,
  p.cost,
  p."manufacturingCost",
  p."minStock",
  p."collectionId"
FROM "Product" p
JOIN "Collection" c ON p."collectionId" = c.id
WHERE c.name = 'Deportivos Dress Sneakers'
  AND p.active = true
  AND p.size IS NOT NULL
  AND p.size ~ '^\d+$'
  AND p.sku ~ ('-' || p.size || '$')
  AND p.name ~ (' — Talla ' || p.size || '$')
ORDER BY regexp_replace(p.name, ' — Talla \d+$', ''), p."createdAt" ASC;

CREATE TEMP TABLE _dds_new_sizes (size TEXT);
INSERT INTO _dds_new_sizes (size) VALUES
  ('39'), ('40'), ('41'), ('42'), ('43'), ('44'), ('45'), ('46');

CREATE TEMP TABLE _dds_new_products AS
SELECT
  m.model || ' — Talla ' || s.size AS name,
  s.size AS size,
  m.sku_prefix || '-' || s.size AS sku,
  m.price,
  m.cost,
  m."manufacturingCost",
  m."minStock",
  m."collectionId"
FROM _dds_models m
CROSS JOIN _dds_new_sizes s;

-- Crea solo las combinaciones que todavía no existen (por SKU o por nombre).
INSERT INTO "Product" (id, sku, name, size, price, cost, "manufacturingCost", "minStock", "collectionId", "updatedAt")
SELECT
  gen_random_uuid()::text,
  n.sku,
  n.name,
  n.size,
  n.price,
  n.cost,
  n."manufacturingCost",
  n."minStock",
  n."collectionId",
  now()
FROM _dds_new_products n
WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.sku = n.sku)
  AND NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.name = n.name);

-- Crea el ítem de inventario en Cueros Wears Club con 0 unidades, para
-- que la talla quede visible ahí aunque todavía no tenga stock.
INSERT INTO "InventoryItem" (id, "productId", "locationId", quantity, "acquisitionType", "unitCost", "updatedAt")
SELECT
  gen_random_uuid()::text,
  p.id,
  (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1),
  0,
  'PURCHASE',
  p.cost,
  now()
FROM _dds_new_products n
JOIN "Product" p ON p.sku = n.sku
WHERE NOT EXISTS (
  SELECT 1 FROM "InventoryItem" ii
  WHERE ii."productId" = p.id
    AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1)
);

DROP TABLE _dds_new_products;
DROP TABLE _dds_new_sizes;
DROP TABLE _dds_models;
