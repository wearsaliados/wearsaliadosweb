-- Simplifica "pendiente de pago" de vendedores: en vez de depender de qué
-- mes se marcó pagado (lo que se "tapaba" al registrar ventas nuevas en un
-- mes ya cerrado), ahora solo cuenta lo marcado con comisión desde
-- "pendingSince" en adelante. Esta migración:
--   1. Agrega la columna "pendingSince".
--   2. Cierra como "pagado" todo lo que cualquier vendedor tuviera
--      acumulado y sin pagar hasta ahora (ya no afecta el cálculo de
--      pendiente, pero deja el historial de "Comisión mensual" en orden).
--   3. Deja "pendingSince" en la medianoche de hoy (hora de Venezuela) para
--      todos los vendedores: de aquí en adelante, lo pendiente es
--      exactamente lo que se vaya marcando con comisión desde hoy.
--   4. Resetea el saldo ajustado a mano a $0 para todos (ya no hace falta:
--      el pendiente de hoy se calcula solo, en vivo, a partir de las ventas).

ALTER TABLE "Seller" ADD COLUMN "pendingSince" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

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
  WHERE sa."sellerId" IS NOT NULL
  GROUP BY sa."sellerId", to_char(sa."saleDate" - interval '4 hours', 'YYYY-MM')
) acc
WHERE NOT EXISTS (
  SELECT 1 FROM "SellerCommissionPayment" p
  WHERE p."sellerId" = acc."sellerId" AND p.month = acc.month
);

UPDATE "Seller"
SET
  "pendingSince" = date_trunc('day', now() - interval '4 hours') + interval '4 hours',
  "openingBalance" = 0;
