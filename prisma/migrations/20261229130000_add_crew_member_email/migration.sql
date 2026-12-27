-- Tripulación Wears: correo del tripulante para promociones (columnas nuevas, opcionales).
ALTER TABLE "CrewMember" ADD COLUMN "email" TEXT;
ALTER TABLE "CrewMember" ADD COLUMN "emailOptIn" BOOLEAN NOT NULL DEFAULT false;
