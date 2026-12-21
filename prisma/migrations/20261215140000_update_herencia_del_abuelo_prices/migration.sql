-- Ajusta el precio, costo y costo de fabricación de todos los productos
-- de la colección "Herencia del Abuelo" (original, no incluye "Herencia
-- del Abuelo Print"): costo $40, fabricación $25, venta $85.

UPDATE "Product" p
SET price = 85, cost = 40, "manufacturingCost" = 25, "updatedAt" = now()
FROM "Collection" c
WHERE p."collectionId" = c.id
  AND c.name = 'Herencia del Abuelo';
