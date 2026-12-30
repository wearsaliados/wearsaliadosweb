-- Permite adjuntar el comprobante de pago al registrar un pago de Cashea.
ALTER TABLE "CasheaSettlement" ADD COLUMN "receiptUrl" TEXT;
