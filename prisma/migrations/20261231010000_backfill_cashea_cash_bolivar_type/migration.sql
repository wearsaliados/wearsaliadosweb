-- Antes de la migración 20261230020000, el inicial de Cashea pagado en
-- efectivo ("Efectivo $") se guardaba con bolivarType NULL, así que no se
-- sumaba al total de Efectivo del cierre de caja. Desde esa migración todo
-- pago de Cashea nuevo se marca explícitamente (EFECTIVO, PUNTO_DE_VENTA o
-- PAGO_MOVIL), así que cualquier fila de Cashea con bolivarType NULL que
-- quede es de antes del arreglo y en efectivo: se corrige retroactivamente.
UPDATE "SalePayment"
SET "bolivarType" = 'EFECTIVO'
WHERE method = 'CASHEA' AND "bolivarType" IS NULL;
