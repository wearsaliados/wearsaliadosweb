-- CreateEnum
CREATE TYPE "GranizadoCategory" AS ENUM ('SABOR', 'FIRMA', 'ESPECIAL', 'AFTER', 'PROMO');

-- CreateEnum
CREATE TYPE "GranizadoPaymentMethod" AS ENUM ('EFECTIVO_USD', 'EFECTIVO_VES', 'PAGO_MOVIL', 'PUNTO_VENTA', 'ZELLE');

-- CreateTable
CREATE TABLE "GranizadoSale" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cashierUserId" TEXT NOT NULL,
    "cashierName" TEXT NOT NULL,
    "tasa" DOUBLE PRECISION NOT NULL,
    "totalUSD" DOUBLE PRECISION NOT NULL,
    "totalVES" DOUBLE PRECISION NOT NULL,
    "changeCurrency" TEXT,
    "changeAmount" DOUBLE PRECISION,
    "changeAmountUSD" DOUBLE PRECISION,
    "voided" BOOLEAN NOT NULL DEFAULT false,
    "voidReason" TEXT,
    "voidedByUserId" TEXT,
    "voidedAt" TIMESTAMP(3),

    CONSTRAINT "GranizadoSale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GranizadoSaleItem" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "productKey" TEXT NOT NULL,
    "category" "GranizadoCategory" NOT NULL,
    "name" TEXT NOT NULL,
    "sabor" TEXT,
    "sizeLabel" TEXT,
    "oz" INTEGER,
    "toppings" TEXT[],
    "quantity" INTEGER NOT NULL,
    "unitPrice" DOUBLE PRECISION NOT NULL,
    "reference" TEXT,

    CONSTRAINT "GranizadoSaleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GranizadoPayment" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "method" "GranizadoPaymentMethod" NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "amountUSD" DOUBLE PRECISION NOT NULL,
    "reference" TEXT,

    CONSTRAINT "GranizadoPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GranizadoClosing" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dayStart" TIMESTAMP(3) NOT NULL,
    "cashierUserId" TEXT,
    "cashierLabel" TEXT NOT NULL,
    "closedByUserId" TEXT NOT NULL,
    "saleCount" INTEGER NOT NULL,
    "totalUSD" DOUBLE PRECISION NOT NULL,
    "expected" JSONB NOT NULL,
    "counted" JSONB NOT NULL,
    "balances" BOOLEAN NOT NULL,
    "notes" TEXT,

    CONSTRAINT "GranizadoClosing_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GranizadoSale_createdAt_idx" ON "GranizadoSale"("createdAt");

-- CreateIndex
CREATE INDEX "GranizadoSaleItem_saleId_idx" ON "GranizadoSaleItem"("saleId");

-- CreateIndex
CREATE INDEX "GranizadoPayment_saleId_idx" ON "GranizadoPayment"("saleId");

-- CreateIndex
CREATE INDEX "GranizadoClosing_dayStart_idx" ON "GranizadoClosing"("dayStart");

-- AddForeignKey
ALTER TABLE "GranizadoSaleItem" ADD CONSTRAINT "GranizadoSaleItem_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "GranizadoSale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GranizadoPayment" ADD CONSTRAINT "GranizadoPayment_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "GranizadoSale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
