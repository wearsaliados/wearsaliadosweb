-- Marca si un regalo o canje (categoría PROMO) se entregó con alcohol
-- (un cóctel de la Carta After) en vez del granizado normal.
ALTER TABLE "GranizadoSaleItem" ADD COLUMN     "hasAlcohol" BOOLEAN NOT NULL DEFAULT false;
