CREATE TYPE "public"."canale_delega" AS ENUM('mail', 'teams', 'voce', 'altro');--> statement-breakpoint
CREATE TABLE "persone" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"email" text[] DEFAULT '{}'::text[] NOT NULL,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "persona_id" uuid;--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "delegata_il" date;--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "canale" "canale_delega";--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "sollecito_il" date;--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "risposta_arrivata_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "persone_nome" ON "persone" USING btree (lower("nome"));--> statement-breakpoint
ALTER TABLE "attivita" ADD CONSTRAINT "attivita_persona_id_persone_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."persone"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attivita_persona" ON "attivita" USING btree ("persona_id");