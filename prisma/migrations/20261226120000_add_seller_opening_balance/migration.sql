-- Agrega un saldo pendiente ajustable a mano por vendedor (para arrancar o
-- corregir el control de comisiones) y, en esta misma migración, deja las
-- comisiones de Andrea, Marianela y Lisseth en el saldo que confirmó el
-- administrador el día de hoy: se marca como pagado todo lo que el sistema
-- tuviera acumulado y sin pagar hasta ahora (no se borra nada, solo se
-- cierra ese historial) y se deja un saldo pendiente nuevo de $6, $9 y $0
-- respectivamente, que se irá sumando con lo que se marque de ahora en
-- adelante.

ALTER TABLE "Seller" ADD COLUMN "openingBalance" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Asegura que las tres vendedoras existan.
INSERT INTO "Seller" (id, name, active, "createdAt")
SELECT gen_random_uuid()::text, v.name, true, now()
FROM (VALUES ('Andrea'), ('Marianela'), ('Lisseth')) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM "Seller" s WHERE s.name = v.name);

-- Cierra como "pagado" todo mes con comisión acumulada que esas tres
-- vendedoras tuvieran sin pagar hasta hoy, con el mismo criterio de mes
-- (hora de Venezuela, UTC-4) que usa la aplicación.
INSERT INTO "SellerCommissionPayment" (id, "sellerId", month, amount, "paidAt")
SELECT
  gen_random_uuid()::text,
  acc."sellerId",
  acc.month,
  acc.total,
  now()
FROM (
  SELECT
    sa."sellerId" AS "sellerId",
    to_char(sa."saleDate" - interval '4 hours', 'YYYY-MM') AS month,
    SUM(sa."sellerCommission") AS total
  FROM "Sale" sa
  JOIN "Seller" se ON se.id = sa."sellerId"
  WHERE se.name IN ('Andrea', 'Marianela', 'Lisseth')
  GROUP BY sa."sellerId", to_char(sa."saleDate" - interval '4 hours', 'YYYY-MM')
) acc
WHERE NOT EXISTS (
  SELECT 1 FROM "SellerCommissionPayment" p
  WHERE p."sellerId" = acc."sellerId" AND p.month = acc.month
);

-- Deja el nuevo saldo pendiente confirmado por el administrador.
UPDATE "Seller" SET "openingBalance" = 6 WHERE name = 'Andrea';
UPDATE "Seller" SET "openingBalance" = 9 WHERE name = 'Marianela';
UPDATE "Seller" SET "openingBalance" = 0 WHERE name = 'Lisseth';
