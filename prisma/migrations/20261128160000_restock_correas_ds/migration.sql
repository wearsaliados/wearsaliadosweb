-- Carga stock a los 5 modelos de "Correas DS" en Cueros Wears Club: 50
-- unidades cada uno, salvo "Correa DS Hanton miel" que recibe 43. La
-- colección y sus productos ya existen desde el catálogo original
-- (seed.ts) — aquí solo se asegura que existan (por si en este entorno no
-- se cargaron) y se suma el stock sin reemplazar el que ya tuvieran.

INSERT INTO "Collection" (id, name)
SELECT gen_random_uuid()::text, 'Correas DS'
WHERE NOT EXISTS (SELECT 1 FROM "Collection" WHERE name = 'Correas DS');

CREATE TEMP TABLE _correas_ds (
  sku TEXT,
  name TEXT,
  qty INT
);

INSERT INTO _correas_ds (sku, name, qty) VALUES
  ('WR-CDS-CORREA-DS-NEGRA-ESPARTANO-UNICA', 'Correa DS Negra espartano', 50),
  ('WR-CDS-CORREA-DS-VERDE-GITANO-UNICA', 'Correa DS Verde gitano', 50),
  ('WR-CDS-CORREA-DS-AZUL-ESPARTANO-UNICA', 'Correa DS Azul espartano', 50),
  ('WR-CDS-CORREA-DS-DALLAS-REAL-UNICA', 'Correa DS Dallas real', 50),
  ('WR-CDS-CORREA-DS-HANTON-MIEL-UNICA', 'Correa DS Hanton miel', 43);

-- Crea los productos que no existan todavía (mismos valores que el
-- catálogo original: $40 venta, $25 costo, $20 fabricación).
INSERT INTO "Product" (id, sku, name, size, price, cost, "manufacturingCost", "minStock", "collectionId", "updatedAt")
SELECT
  gen_random_uuid()::text,
  cds.sku,
  cds.name,
  'Única',
  40,
  25,
  20,
  2,
  c.id,
  now()
FROM _correas_ds cds
CROSS JOIN (SELECT id FROM "Collection" WHERE name = 'Correas DS') c
WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.sku = cds.sku);

-- Crea o incrementa el ítem de inventario en Cueros Wears Club.
INSERT INTO "InventoryItem" (id, "productId", "locationId", quantity, "acquisitionType", "unitCost", "updatedAt")
SELECT
  gen_random_uuid()::text,
  p.id,
  (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1),
  cds.qty,
  'PURCHASE',
  p.cost,
  now()
FROM _correas_ds cds
JOIN "Product" p ON p.sku = cds.sku
ON CONFLICT ("productId", "locationId")
DO UPDATE SET quantity = "InventoryItem".quantity + EXCLUDED.quantity, "updatedAt" = now();

-- Deja constancia del movimiento con el monto exacto que se sumó.
INSERT INTO "InventoryMovement" (id, "inventoryItemId", type, "quantityDelta", note)
SELECT gen_random_uuid()::text, ii.id, 'RECEIVE', cds.qty, 'Recepción de mercancía nueva'
FROM _correas_ds cds
JOIN "Product" p ON p.sku = cds.sku
JOIN "InventoryItem" ii
  ON ii."productId" = p.id
  AND ii."locationId" = (SELECT id FROM "Location" WHERE id = 'loc-store-1' OR name = 'Cueros Wears Club' LIMIT 1);

DROP TABLE _correas_ds;
