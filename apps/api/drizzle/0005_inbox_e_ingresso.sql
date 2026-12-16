CREATE TYPE "public"."fonte_posta" AS ENUM('outlook', 'gmail');--> statement-breakpoint
CREATE TYPE "public"."fonte_voce" AS ENUM('outlook', 'gmail', 'appunto', 'riguarda');--> statement-breakpoint
CREATE TYPE "public"."stato_voce" AS ENUM('da_smistare', 'smistata', 'scartata');--> statement-breakpoint
CREATE TYPE "public"."tipo_posta" AS ENUM('da_fare', 'da_rispondere');--> statement-breakpoint
CREATE TABLE "collegamenti_posta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"fonte" "fonte_posta" NOT NULL,
	"message_id" text,
	"thread_id" text,
	"riferimento" text,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "giri_posta" (
	"fonte" "fonte_posta" PRIMARY KEY NOT NULL,
	"ultimo_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inbox_voci" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contesto" "contesto" NOT NULL,
	"fonte" "fonte_voce" NOT NULL,
	"message_id" text,
	"thread_id" text,
	"mittente_nome" text,
	"mittente_email" text,
	"data_mail" timestamp with time zone,
	"oggetto" text,
	"richiesta_testuale" text NOT NULL,
	"tipo" "tipo_posta",
	"proposta_scheda_id" uuid,
	"proposta_area_id" uuid,
	"proposta_titolo" text,
	"proposta_scadenza" date,
	"proposta_pianificata" date,
	"riferimento" text,
	"stato" "stato_voce" DEFAULT 'da_smistare' NOT NULL,
	"attivita_id" uuid,
	"rientro_tipo" text,
	"rientro_id" uuid,
	"dispositivo" text,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "tipo_posta" "tipo_posta";--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "posta_ricevuta_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "risposta_da" text;--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "risposta_oggetto" text;--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "risposta_testo" text;--> statement-breakpoint
ALTER TABLE "collegamenti_posta" ADD CONSTRAINT "collegamenti_posta_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_voci" ADD CONSTRAINT "inbox_voci_proposta_scheda_id_schede_id_fk" FOREIGN KEY ("proposta_scheda_id") REFERENCES "public"."schede"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_voci" ADD CONSTRAINT "inbox_voci_proposta_area_id_aree_id_fk" FOREIGN KEY ("proposta_area_id") REFERENCES "public"."aree"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_voci" ADD CONSTRAINT "inbox_voci_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "collegamenti_attivita" ON "collegamenti_posta" USING btree ("attivita_id");--> statement-breakpoint
CREATE INDEX "collegamenti_thread" ON "collegamenti_posta" USING btree ("thread_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inbox_voci_messaggio" ON "inbox_voci" USING btree ("fonte","message_id");--> statement-breakpoint
CREATE INDEX "inbox_voci_contesto_stato" ON "inbox_voci" USING btree ("contesto","stato");--> statement-breakpoint
CREATE INDEX "inbox_voci_thread" ON "inbox_voci" USING btree ("thread_id");