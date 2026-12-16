-- Le riunioni e le serie si legano anche a una cartella (1° dicembre 2026, docs/modifica-riunioni-cartella.md).
-- La colonna è piena solo per quelle legate alla cartella e non a un progetto. Eliminata la cartella,
-- la riunione resta nell'Area.
ALTER TABLE "riunioni" ADD COLUMN "cartella_id" uuid;--> statement-breakpoint
ALTER TABLE "serie_riunioni" ADD COLUMN "cartella_id" uuid;--> statement-breakpoint
ALTER TABLE "riunioni" ADD CONSTRAINT "riunioni_cartella_id_cartelle_id_fk" FOREIGN KEY ("cartella_id") REFERENCES "public"."cartelle"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serie_riunioni" ADD CONSTRAINT "serie_riunioni_cartella_id_cartelle_id_fk" FOREIGN KEY ("cartella_id") REFERENCES "public"."cartelle"("id") ON DELETE set null ON UPDATE no action;