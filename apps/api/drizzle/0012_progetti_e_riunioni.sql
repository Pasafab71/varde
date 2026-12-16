CREATE TYPE "public"."fonte_riunione" AS ENUM('dixit', 'nota_vocale', 'importata');--> statement-breakpoint
CREATE TYPE "public"."stato_progetto" AS ENUM('attivo', 'chiuso');--> statement-breakpoint
CREATE TABLE "progetti" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contesto" "contesto" NOT NULL,
	"area_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"ordine" integer DEFAULT 0 NOT NULL,
	"stato" "stato_progetto" DEFAULT 'attivo' NOT NULL,
	"chiuso_at" timestamp with time zone,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "riunioni" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contesto" "contesto" NOT NULL,
	"chiave" text NOT NULL,
	"titolo" text NOT NULL,
	"data" date NOT NULL,
	"ora" time,
	"durata_min" integer,
	"area_id" uuid,
	"progetto_id" uuid,
	"scheda_id" uuid,
	"serie_id" uuid,
	"fonte" "fonte_riunione" NOT NULL,
	"resoconto" text DEFAULT '' NOT NULL,
	"minuta" text,
	"minuta_modificata" boolean DEFAULT false NOT NULL,
	"minuta_inviata_il" date,
	"riferimento" text,
	"aperta_at" timestamp with time zone,
	"testo_ricerca" "tsvector",
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "riunioni_persone" (
	"riunione_id" uuid NOT NULL,
	"persona_id" uuid NOT NULL,
	"ordine" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "riunioni_persone_riunione_id_persona_id_pk" PRIMARY KEY("riunione_id","persona_id")
);
--> statement-breakpoint
CREATE TABLE "serie_riunioni" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contesto" "contesto" NOT NULL,
	"nome" text NOT NULL,
	"area_id" uuid,
	"progetto_id" uuid,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "progetto_id" uuid;--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "riunione_id" uuid;--> statement-breakpoint
ALTER TABLE "inbox_voci" ADD COLUMN "riunione_id" uuid;--> statement-breakpoint
ALTER TABLE "inbox_voci" ADD COLUMN "motivo" text;--> statement-breakpoint
ALTER TABLE "ricorrenze" ADD COLUMN "progetto_id" uuid;--> statement-breakpoint
ALTER TABLE "schede" ADD COLUMN "progetto_id" uuid;--> statement-breakpoint
ALTER TABLE "progetti" ADD CONSTRAINT "progetti_area_id_aree_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."aree"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riunioni" ADD CONSTRAINT "riunioni_area_id_aree_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."aree"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riunioni" ADD CONSTRAINT "riunioni_progetto_id_progetti_id_fk" FOREIGN KEY ("progetto_id") REFERENCES "public"."progetti"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riunioni" ADD CONSTRAINT "riunioni_scheda_id_schede_id_fk" FOREIGN KEY ("scheda_id") REFERENCES "public"."schede"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riunioni" ADD CONSTRAINT "riunioni_serie_id_serie_riunioni_id_fk" FOREIGN KEY ("serie_id") REFERENCES "public"."serie_riunioni"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riunioni_persone" ADD CONSTRAINT "riunioni_persone_riunione_id_riunioni_id_fk" FOREIGN KEY ("riunione_id") REFERENCES "public"."riunioni"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riunioni_persone" ADD CONSTRAINT "riunioni_persone_persona_id_persone_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."persone"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serie_riunioni" ADD CONSTRAINT "serie_riunioni_area_id_aree_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."aree"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serie_riunioni" ADD CONSTRAINT "serie_riunioni_progetto_id_progetti_id_fk" FOREIGN KEY ("progetto_id") REFERENCES "public"."progetti"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "progetti_area_nome" ON "progetti" USING btree ("area_id",lower("nome"));--> statement-breakpoint
CREATE INDEX "progetti_contesto" ON "progetti" USING btree ("contesto");--> statement-breakpoint
CREATE UNIQUE INDEX "riunioni_chiave" ON "riunioni" USING btree ("chiave");--> statement-breakpoint
CREATE INDEX "riunioni_contesto_data" ON "riunioni" USING btree ("contesto","data");--> statement-breakpoint
CREATE INDEX "riunioni_ricerca" ON "riunioni" USING gin ("testo_ricerca");--> statement-breakpoint
CREATE INDEX "riunioni_persone_persona" ON "riunioni_persone" USING btree ("persona_id");--> statement-breakpoint
CREATE UNIQUE INDEX "serie_riunioni_nome" ON "serie_riunioni" USING btree ("contesto",lower("nome"));--> statement-breakpoint
ALTER TABLE "attivita" ADD CONSTRAINT "attivita_progetto_id_progetti_id_fk" FOREIGN KEY ("progetto_id") REFERENCES "public"."progetti"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attivita" ADD CONSTRAINT "attivita_riunione_id_riunioni_id_fk" FOREIGN KEY ("riunione_id") REFERENCES "public"."riunioni"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_voci" ADD CONSTRAINT "inbox_voci_riunione_id_riunioni_id_fk" FOREIGN KEY ("riunione_id") REFERENCES "public"."riunioni"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ricorrenze" ADD CONSTRAINT "ricorrenze_progetto_id_progetti_id_fk" FOREIGN KEY ("progetto_id") REFERENCES "public"."progetti"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schede" ADD CONSTRAINT "schede_progetto_id_progetti_id_fk" FOREIGN KEY ("progetto_id") REFERENCES "public"."progetti"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attivita_riunione" ON "attivita" USING btree ("riunione_id");