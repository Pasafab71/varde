-- Gli impegni del calendario tengono le categorie di Outlook, per GET /ingresso/calendario, e il segno
-- «tolto» degli impegni provvisori che Fabrizio toglie dall'Agenda (2 dicembre 2026,
-- docs/modifica-calendario-lettura.md). Solo colonne nuove.
ALTER TABLE "impegni_calendario" ADD COLUMN "categorie" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "impegni_calendario" ADD COLUMN "tolto" timestamp with time zone;
