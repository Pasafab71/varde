CREATE TYPE "public"."regola_ricorrenza" AS ENUM('fissa', 'dal_completamento');--> statement-breakpoint
CREATE TABLE "modelli_scheda" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contesto" "contesto" NOT NULL,
	"nome" text NOT NULL,
	"titolo_modello" text NOT NULL,
	"modalita" "modalita_scheda" DEFAULT 'sequenziale' NOT NULL,
	"passi" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ricorrenze" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contesto" "contesto" NOT NULL,
	"area_id" uuid,
	"titolo" text NOT NULL,
	"regola" "regola_ricorrenza" NOT NULL,
	"giorni_settimana" smallint[],
	"giorno_mese" smallint,
	"intervallo_giorni" integer,
	"prossima_il" date NOT NULL,
	"ultima_fatta_il" date,
	"attiva" boolean DEFAULT true NOT NULL,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "ricorrenza_id" uuid;--> statement-breakpoint
ALTER TABLE "ricorrenze" ADD CONSTRAINT "ricorrenze_area_id_aree_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."aree"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ricorrenze_contesto" ON "ricorrenze" USING btree ("contesto","attiva");--> statement-breakpoint
ALTER TABLE "attivita" ADD CONSTRAINT "attivita_ricorrenza_id_ricorrenze_id_fk" FOREIGN KEY ("ricorrenza_id") REFERENCES "public"."ricorrenze"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attivita_ricorrenza" ON "attivita" USING btree ("ricorrenza_id");