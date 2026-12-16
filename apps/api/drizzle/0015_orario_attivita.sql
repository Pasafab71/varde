ALTER TABLE "attivita" ADD COLUMN "ora" time;--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "durata_min" integer;--> statement-breakpoint
ALTER TABLE "impostazioni" ADD COLUMN "lavoro_dalle" time DEFAULT '09:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "impostazioni" ADD COLUMN "lavoro_alle" time DEFAULT '18:00' NOT NULL;