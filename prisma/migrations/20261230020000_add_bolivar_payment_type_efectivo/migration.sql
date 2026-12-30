-- Permite marcar el inicial de Cashea pagado en dólares en efectivo, para
-- que se sume al total de Efectivo del cierre de caja (igual que ya se hace
-- con Punto de venta y Pago móvil).
ALTER TYPE "BolivarPaymentType" ADD VALUE 'EFECTIVO';
