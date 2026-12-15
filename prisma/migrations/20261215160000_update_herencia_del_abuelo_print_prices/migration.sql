-- Aplica los mismos precios de "Herencia del Abuelo" (costo $40,
-- fabricación $25, venta $85) a todos los productos de "Herencia del
-- Abuelo Print".

UPDATE "Product" p
SET price = 85, cost = 40, "manufacturingCost" = 25, "updatedAt" = now()
FROM "Collection" c
WHERE p."collectionId" = c.id
  AND c.name = 'Herencia del Abuelo Print';
