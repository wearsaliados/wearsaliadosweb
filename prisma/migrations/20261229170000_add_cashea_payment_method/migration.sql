-- Agrega Cashea como método de pago para las ventas de la caja principal
-- (no aplica a Granizados). Cada pago con Cashea guarda el inicial recibido
-- hoy (amountUSD, igual que los demás métodos) y aparte lo que queda
-- financiando Cashea (casheaFinancedUSD), que es una cuenta por cobrar y no
-- dinero en caja. "reference" guarda el número de orden que da Cashea.
--
-- "CasheaSettlement" es el historial de depósitos/pagos que hace Cashea
-- para saldar lo financiado. El saldo pendiente que Cashea debe es:
-- suma(SalePayment.casheaFinancedUSD) - suma(CasheaSettlement.amountUSD).

ALTER TYPE "PaymentMethod" ADD VALUE 'CASHEA';

ALTER TABLE "SalePayment" ADD COLUMN "casheaFinancedUSD" DOUBLE PRECISION;
ALTER TABLE "SalePayment" ADD COLUMN "reference" TEXT;

CREATE TABLE "CasheaSettlement" (
  "id" TEXT NOT NULL,
  "amountUSD" DOUBLE PRECISION NOT NULL,
  "note" TEXT,
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CasheaSettlement_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "CasheaSettlement" ADD CONSTRAINT "CasheaSettlement_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
