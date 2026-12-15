-- Refuerza el cambio de usuario/contraseña del cajero "Marianela" →
-- "milleniummall" / 7654321: la migración anterior dependía de que el
-- renombre de "Cashier"."name" a 'Caja Millenium Mall' ya hubiera
-- funcionado. Esta versión no depende de eso — compara directamente
-- contra el correo/usuario real ('marianela', visto en pantalla) sin
-- importar mayúsculas/espacios, y es segura de volver a correr.

UPDATE "Cashier"
SET name = 'Caja Millenium Mall', "updatedAt" = now()
WHERE lower(trim(name)) = 'marianela';

UPDATE "User"
SET email = 'milleniummall',
    "passwordHash" = '$2b$10$iEGidONjDJNTNFJZIphdEe3wLdzfto9WElVvonWz4WkHV8T2Xd5RG',
    "mustChangePw" = false,
    "updatedAt" = now()
WHERE role = 'CASHIER'
  AND (
    lower(trim(email)) = 'marianela'
    OR id IN (SELECT "userId" FROM "Cashier" WHERE name = 'Caja Millenium Mall')
  );
