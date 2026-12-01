-- Las cartas compartidas entre Speed Duel y Rush Duel deben
-- existir como filas independientes. El nombre deja de ser
-- único global y pasa a serlo por formato.
DROP INDEX IF EXISTS "Card_name_key";

CREATE UNIQUE INDEX "Card_name_format_key" ON "Card"("name", "format");
