CREATE TABLE "chiavi_push" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"pubblica" text NOT NULL,
	"privata" text NOT NULL,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "corsi_stato" (
	"scheda_id" uuid PRIMARY KEY NOT NULL,
	"pausa_fino" timestamp with time zone,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lezioni" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scheda_id" uuid NOT NULL,
	"corso_id" uuid,
	"corso" text NOT NULL,
	"avviata_at" timestamp with time zone NOT NULL,
	"controllo_at" timestamp with time zone NOT NULL,
	"finita_at" timestamp with time zone,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifiche_inviate" (
	"chiave" text PRIMARY KEY NOT NULL,
	"tipo" text NOT NULL,
	"inviata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_iscrizioni" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"dispositivo" text,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "impostazioni" ADD COLUMN "ancora_breve_min" integer DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE "impostazioni" ADD COLUMN "ancora_lungo_min" integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE "impostazioni" ADD COLUMN "ora_solleciti" time DEFAULT '09:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "corsi_stato" ADD CONSTRAINT "corsi_stato_scheda_id_schede_id_fk" FOREIGN KEY ("scheda_id") REFERENCES "public"."schede"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lezioni" ADD CONSTRAINT "lezioni_scheda_id_schede_id_fk" FOREIGN KEY ("scheda_id") REFERENCES "public"."schede"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lezioni" ADD CONSTRAINT "lezioni_corso_id_attivita_id_fk" FOREIGN KEY ("corso_id") REFERENCES "public"."attivita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lezioni_scheda" ON "lezioni" USING btree ("scheda_id","avviata_at");--> statement-breakpoint
CREATE UNIQUE INDEX "push_iscrizioni_endpoint" ON "push_iscrizioni" USING btree ("endpoint");