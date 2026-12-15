-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "groupId" TEXT;

-- CreateTable
CREATE TABLE "SalePayment" (
    "id" TEXT NOT NULL,
    "saleGroupId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amountUSD" DOUBLE PRECISION NOT NULL,
    "amountVES" DOUBLE PRECISION,
    "exchangeRate" DOUBLE PRECISION,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExchangeRate" (
    "id" TEXT NOT NULL,
    "manualRate" DOUBLE PRECISION,
    "bcvRate" DOUBLE PRECISION,
    "bcvFetchedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExchangeRate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Sale_groupId_idx" ON "Sale"("groupId");

-- CreateIndex
CREATE INDEX "SalePayment_saleGroupId_idx" ON "SalePayment"("saleGroupId");

-- AddForeignKey
ALTER TABLE "SalePayment" ADD CONSTRAINT "SalePayment_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Cajero "Marianela" pasa a llamarse "Caja Millenium Mall".
UPDATE "Cashier" SET name = 'Caja Millenium Mall', "updatedAt" = now() WHERE name = 'Marianela';
