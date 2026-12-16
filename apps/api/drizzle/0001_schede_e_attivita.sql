CREATE TYPE "public"."contesto" AS ENUM('lavoro', 'personale');--> statement-breakpoint
CREATE TYPE "public"."modalita_scheda" AS ENUM('sequenziale', 'parallela');--> statement-breakpoint
CREATE TYPE "public"."origine_attivita" AS ENUM('manuale', 'outlook', 'gmail', 'appunto', 'claude', 'ricorrenza');--> statement-breakpoint
CREATE TYPE "public"."stato_attivita" AS ENUM('aperta', 'fatta', 'un_giorno', 'scartata');--> statement-breakpoint
CREATE TYPE "public"."stato_scheda" AS ENUM('in_corso', 'attiva', 'un_giorno', 'chiusa');--> statement-breakpoint
CREATE TYPE "public"."tipo_scheda" AS ENUM('normale', 'corso');--> statement-breakpoint
CREATE TABLE "aree" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contesto" "contesto" NOT NULL,
	"nome" text NOT NULL,
	"ordine" integer DEFAULT 0 NOT NULL,
	"archiviata" boolean DEFAULT false NOT NULL,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attivita" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contesto" "contesto" NOT NULL,
	"scheda_id" uuid,
	"area_id" uuid,
	"titolo" text NOT NULL,
	"note" text,
	"ordine" integer DEFAULT 0 NOT NULL,
	"stato" "stato_attivita" DEFAULT 'aperta' NOT NULL,
	"pianificata_il" date,
	"scadenza" date,
	"rinvii" integer DEFAULT 0 NOT NULL,
	"prima_di_tutto" smallint,
	"prima_di_tutto_il" date,
	"origine" "origine_attivita" DEFAULT 'manuale' NOT NULL,
	"fatta_at" timestamp with time zone,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "giri_notturni" (
	"giorno" date PRIMARY KEY NOT NULL,
	"eseguito_at" timestamp with time zone DEFAULT now() NOT NULL,
	"attivita_rinviate" integer NOT NULL,
	"prima_di_tutto_azzerate" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schede" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contesto" "contesto" NOT NULL,
	"area_id" uuid,
	"titolo" text NOT NULL,
	"colore" text NOT NULL,
	"stato" "stato_scheda" DEFAULT 'attiva' NOT NULL,
	"modalita" "modalita_scheda" DEFAULT 'sequenziale' NOT NULL,
	"tipo" "tipo_scheda" DEFAULT 'normale' NOT NULL,
	"scadenza" date,
	"riguarda_il" date,
	"toccata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"chiusa_at" timestamp with time zone,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attivita" ADD CONSTRAINT "attivita_scheda_id_schede_id_fk" FOREIGN KEY ("scheda_id") REFERENCES "public"."schede"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attivita" ADD CONSTRAINT "attivita_area_id_aree_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."aree"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schede" ADD CONSTRAINT "schede_area_id_aree_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."aree"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "aree_contesto_nome" ON "aree" USING btree ("contesto",lower("nome"));--> statement-breakpoint
CREATE INDEX "attivita_contesto_stato" ON "attivita" USING btree ("contesto","stato");--> statement-breakpoint
CREATE INDEX "attivita_scheda" ON "attivita" USING btree ("scheda_id");--> statement-breakpoint
CREATE INDEX "schede_contesto_stato" ON "schede" USING btree ("contesto","stato");