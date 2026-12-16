CREATE TABLE "cartelle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contesto" "contesto" NOT NULL,
	"area_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"ordine" integer DEFAULT 0 NOT NULL,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "progetti" ADD COLUMN "cartella_id" uuid;--> statement-breakpoint
ALTER TABLE "progetti" ADD COLUMN "scadenza" date;--> statement-breakpoint
ALTER TABLE "cartelle" ADD CONSTRAINT "cartelle_area_id_aree_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."aree"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cartelle_area_nome" ON "cartelle" USING btree ("area_id",lower("nome"));--> statement-breakpoint
ALTER TABLE "progetti" ADD CONSTRAINT "progetti_cartella_id_cartelle_id_fk" FOREIGN KEY ("cartella_id") REFERENCES "public"."cartelle"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Le riunioni non stanno più nelle schede, che diventano le attività (gerarchia, 1° dicembre 2026): una
-- riunione legata a una scheda passa al progetto della scheda, o alla sua Area se la scheda non ha un
-- progetto. La riunione risulta modificata, così la copia sul Mac ne riscrive l'intestazione.
UPDATE "riunioni" AS r SET
  "progetto_id" = COALESCE(r."progetto_id", s."progetto_id"),
  "area_id" = COALESCE(r."area_id", s."area_id"),
  "scheda_id" = NULL,
  "aggiornata_at" = now()
FROM "schede" AS s
WHERE r."scheda_id" = s."id";
