-- CreateTable
CREATE TABLE "Seller" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Seller_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerCommissionPayment" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerCommissionPayment_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "sellerId" TEXT,
ADD COLUMN     "sellerCommission" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "Seller_name_key" ON "Seller"("name");

-- CreateIndex
CREATE UNIQUE INDEX "SellerCommissionPayment_sellerId_month_key" ON "SellerCommissionPayment"("sellerId", "month");

-- AddForeignKey
ALTER TABLE "SellerCommissionPayment" ADD CONSTRAINT "SellerCommissionPayment_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Vendedoras iniciales (se pueden agregar más desde el panel de admin).
INSERT INTO "Seller" (id, name)
SELECT gen_random_uuid()::text, n
FROM (VALUES ('Lisseth'), ('Marianela'), ('Andrea')) AS v(n)
WHERE NOT EXISTS (SELECT 1 FROM "Seller" WHERE name = v.n);
