CREATE TABLE "impostazioni" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"giorni_sollecito" integer DEFAULT 3 NOT NULL,
	"soglia_scadenza" integer DEFAULT 3 NOT NULL,
	"soglia_ferma" integer DEFAULT 3 NOT NULL,
	"soglia_revisione_rinvii" integer DEFAULT 5 NOT NULL,
	"controllo_lezione_min" integer DEFAULT 15 NOT NULL,
	"inattivita_corsi_min" integer DEFAULT 45 NOT NULL,
	"corsi_dalle" time DEFAULT '08:30' NOT NULL,
	"corsi_alle" time DEFAULT '20:00' NOT NULL,
	"ferie" date[] DEFAULT '{}'::date[] NOT NULL,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Le impostazioni sono una riga sola, con i valori predefiniti: la crea la migrazione, non l'API.
INSERT INTO "impostazioni" DEFAULT VALUES;
