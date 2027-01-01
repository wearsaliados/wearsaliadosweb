-- CreateEnum
CREATE TYPE "ExpenseType" AS ENUM ('GASTO', 'INVERSION');

-- AlterTable
ALTER TABLE "CashClosing" ADD COLUMN     "expenseTotal" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "CashExpense" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" "ExpenseType" NOT NULL,
    "description" TEXT NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "amountUSD" DOUBLE PRECISION NOT NULL,
    "amountVES" DOUBLE PRECISION,
    "exchangeRate" DOUBLE PRECISION,
    "receiptUrl" TEXT,
    "cashierUserId" TEXT NOT NULL,
    "cashClosingId" TEXT,

    CONSTRAINT "CashExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GranizadoExpense" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" "ExpenseType" NOT NULL,
    "description" TEXT NOT NULL,
    "paymentMethod" "GranizadoPaymentMethod" NOT NULL,
    "amountUSD" DOUBLE PRECISION NOT NULL,
    "amountVES" DOUBLE PRECISION,
    "exchangeRate" DOUBLE PRECISION,
    "receiptUrl" TEXT,
    "cashierUserId" TEXT NOT NULL,
    "cashierName" TEXT NOT NULL,

    CONSTRAINT "GranizadoExpense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CashExpense_cashierUserId_idx" ON "CashExpense"("cashierUserId");

-- CreateIndex
CREATE INDEX "GranizadoExpense_createdAt_idx" ON "GranizadoExpense"("createdAt");

-- AddForeignKey
ALTER TABLE "CashExpense" ADD CONSTRAINT "CashExpense_cashierUserId_fkey" FOREIGN KEY ("cashierUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashExpense" ADD CONSTRAINT "CashExpense_cashClosingId_fkey" FOREIGN KEY ("cashClosingId") REFERENCES "CashClosing"("id") ON DELETE SET NULL ON UPDATE CASCADE;
