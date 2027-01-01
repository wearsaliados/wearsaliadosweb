-- Tripulación Wears: solicitudes del enlace de la tarjeta por WhatsApp (tabla nueva).
CREATE TABLE "CrewLinkRequest" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "sentAuto" BOOLEAN NOT NULL DEFAULT false,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrewLinkRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CrewLinkRequest_sentAt_createdAt_idx" ON "CrewLinkRequest"("sentAt", "createdAt");

ALTER TABLE "CrewLinkRequest" ADD CONSTRAINT "CrewLinkRequest_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CrewMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
