-- Actualiza precio de venta, costo y costo de fabricación de todos los
-- productos de cada una de estas colecciones (coincide por el nombre
-- exacto de la colección, sin importar si el producto está activo o no).

CREATE TEMP TABLE _price_updates (
  collection_name TEXT,
  price NUMERIC,
  cost NUMERIC,
  manufacturing_cost NUMERIC
);

INSERT INTO _price_updates (collection_name, price, cost, manufacturing_cost) VALUES
  ('Riñoneras Vela Urban', 80, 40, 25),
  ('Náuticos Vela Urban', 85, 40, 25),
  ('Náuticos Kids', 60, 40, 25),
  ('Náuticos Clásicos', 60, 40, 25),
  ('M Jane', 100, 60, 35),
  ('C4bos', 110, 60, 35),
  ('Feline', 110, 60, 35),
  ('Zuecos Cala Print', 85, 45, 30),
  ('Zuecos Cala', 85, 45, 30),
  ('Carteras DS', 50, 30, 15),
  ('Correas C4bos', 40, 25, 20),
  ('Correas Feline', 40, 25, 20),
  ('Correas M Jane', 40, 25, 20),
  ('Herencia del Abuelo', 80, 40, 25),
  ('Herencia del Abuelo Print', 80, 40, 25),
  ('Driver''s', 60, 30, 25),
  ('Deportivos Dress Sneakers', 150, 70, 50),
  ('Deportivos Dress Sneakers (colección antigua)', 150, 70, 50),
  ('Correas DS', 40, 25, 20),
  ('Correas de Caballero', 30, 25, 20),
  ('Correas Apple Watch', 40, 30, 10),
  ('Carteras Damas', 190, 90, 70),
  ('Carriel', 140, 90, 50);

UPDATE "Product" p
SET price = u.price,
    cost = u.cost,
    "manufacturingCost" = u.manufacturing_cost,
    "updatedAt" = now()
FROM "Collection" c
JOIN _price_updates u ON u.collection_name = c.name
WHERE p."collectionId" = c.id;

DROP TABLE _price_updates;
