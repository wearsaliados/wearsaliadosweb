-- CreateEnum
CREATE TYPE "BolivarPaymentType" AS ENUM ('PUNTO_DE_VENTA', 'PAGO_MOVIL');

-- AlterTable
ALTER TABLE "SalePayment" ADD COLUMN     "bolivarType" "BolivarPaymentType";

-- Cambia el usuario y la contraseña con los que el cajero "Caja Millenium
-- Mall" (antes "Marianela") entra al sistema. Contraseña: 7654321.
UPDATE "User" u
SET email = 'milleniummall',
    "passwordHash" = '$2b$10$iEGidONjDJNTNFJZIphdEe3wLdzfto9WElVvonWz4WkHV8T2Xd5RG',
    "mustChangePw" = false,
    "updatedAt" = now()
FROM "Cashier" c
WHERE c."userId" = u.id
  AND c.name = 'Caja Millenium Mall';
