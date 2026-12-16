-- 0.9.0: i corsi online sono stati tolti dall'app (docs/specifica-viste-oggi-domani-settimana.md).
-- Si cancellano i loro dati: le schede dei corsi con i loro task, le lezioni, le pause, le notifiche
-- dei corsi già inviate, e le Aree che contenevano solo schede dei corsi (per esempio «Corso IA»).
-- Tabelle, colonne e il valore «corso» dell'enum restano, vuoti: le migrazioni sono solo additive.
--
-- Prima di cancellare, ogni riga che si cancella o si cambia si copia, così com'è, in una tabella
-- `copia_corsi_<tabella>`: è il backup di questa migrazione, nello stesso database (chiesto da
-- Fabrizio il 26 novembre 2026). Per rimettere una riga basta un INSERT … SELECT dalla sua copia.

-- 1. Le copie.
CREATE TABLE IF NOT EXISTS "copia_corsi_aree" (LIKE "aree");
--> statement-breakpoint
INSERT INTO "copia_corsi_aree"
SELECT * FROM "aree" a
WHERE EXISTS (SELECT 1 FROM "schede" s WHERE s."area_id" = a."id" AND s."tipo" = 'corso')
  AND NOT EXISTS (SELECT 1 FROM "schede" s WHERE s."area_id" = a."id" AND s."tipo" <> 'corso')
  AND NOT EXISTS (SELECT 1 FROM "attivita" t WHERE t."area_id" = a."id")
  AND NOT EXISTS (SELECT 1 FROM "ricorrenze" r WHERE r."area_id" = a."id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "copia_corsi_schede" (LIKE "schede");
--> statement-breakpoint
INSERT INTO "copia_corsi_schede" SELECT * FROM "schede" WHERE "tipo" = 'corso';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "copia_corsi_attivita" (LIKE "attivita");
--> statement-breakpoint
INSERT INTO "copia_corsi_attivita"
SELECT t.* FROM "attivita" t JOIN "schede" s ON s."id" = t."scheda_id" WHERE s."tipo" = 'corso';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "copia_corsi_collegamenti_posta" (LIKE "collegamenti_posta");
--> statement-breakpoint
INSERT INTO "copia_corsi_collegamenti_posta"
SELECT c.* FROM "collegamenti_posta" c WHERE c."attivita_id" IN (SELECT "id" FROM "copia_corsi_attivita");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "copia_corsi_inbox_voci" (LIKE "inbox_voci");
--> statement-breakpoint
INSERT INTO "copia_corsi_inbox_voci"
SELECT v.* FROM "inbox_voci" v
WHERE (v."rientro_tipo" = 'scheda' AND v."rientro_id" IN (SELECT "id" FROM "copia_corsi_schede"))
   OR (v."rientro_tipo" = 'attivita' AND v."rientro_id" IN (SELECT "id" FROM "copia_corsi_attivita"))
   OR v."attivita_id" IN (SELECT "id" FROM "copia_corsi_attivita");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "copia_corsi_lezioni" (LIKE "lezioni");
--> statement-breakpoint
INSERT INTO "copia_corsi_lezioni" SELECT * FROM "lezioni";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "copia_corsi_stato" (LIKE "corsi_stato");
--> statement-breakpoint
INSERT INTO "copia_corsi_stato" SELECT * FROM "corsi_stato";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "copia_corsi_notifiche_inviate" (LIKE "notifiche_inviate");
--> statement-breakpoint
INSERT INTO "copia_corsi_notifiche_inviate" SELECT * FROM "notifiche_inviate" WHERE "tipo" IN ('avvio', 'controllo', 'inattivita');
--> statement-breakpoint

-- 2. La cancellazione. Prima le Aree con soltanto schede dei corsi: niente altre schede, attività
-- sciolte o ricorrenti.
DELETE FROM "aree" WHERE "id" IN (SELECT "id" FROM "copia_corsi_aree");
--> statement-breakpoint
DELETE FROM "lezioni";
--> statement-breakpoint
DELETE FROM "corsi_stato";
--> statement-breakpoint
DELETE FROM "notifiche_inviate" WHERE "tipo" IN ('avvio', 'controllo', 'inattivita');
--> statement-breakpoint
DELETE FROM "inbox_voci"
WHERE ("rientro_tipo" = 'scheda' AND "rientro_id" IN (SELECT "id" FROM "schede" WHERE "tipo" = 'corso'))
   OR ("rientro_tipo" = 'attivita' AND "rientro_id" IN (
     SELECT t."id" FROM "attivita" t JOIN "schede" s ON s."id" = t."scheda_id" WHERE s."tipo" = 'corso'));
--> statement-breakpoint
UPDATE "inbox_voci" SET "attivita_id" = NULL, "aggiornata_at" = now()
WHERE "attivita_id" IN (SELECT t."id" FROM "attivita" t JOIN "schede" s ON s."id" = t."scheda_id" WHERE s."tipo" = 'corso');
--> statement-breakpoint
DELETE FROM "collegamenti_posta"
WHERE "attivita_id" IN (SELECT t."id" FROM "attivita" t JOIN "schede" s ON s."id" = t."scheda_id" WHERE s."tipo" = 'corso');
--> statement-breakpoint
DELETE FROM "attivita" WHERE "scheda_id" IN (SELECT "id" FROM "schede" WHERE "tipo" = 'corso');
--> statement-breakpoint
DELETE FROM "schede" WHERE "tipo" = 'corso';
