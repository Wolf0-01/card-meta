-- Fecha original de lanzamiento en Duel Links y bandera para
-- ocultar las cartas base de YGOPRODeck que nunca se lanzaron.
ALTER TABLE "Card"
ADD COLUMN "releasedAt" TIMESTAMP(3),
ADD COLUMN "isReleased" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "Card_format_isReleased_idx" ON "Card"("format", "isReleased");
