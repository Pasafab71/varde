CREATE TYPE "public"."fonte_calendario" AS ENUM('outlook');--> statement-breakpoint
CREATE TYPE "public"."stato_impegno" AS ENUM('occupato', 'provvisorio', 'fuori_sede', 'altrove', 'libero');--> statement-breakpoint
CREATE TABLE "impegni_calendario" (
	"fonte" "fonte_calendario" NOT NULL,
	"id" text NOT NULL,
	"inizio" timestamp with time zone NOT NULL,
	"fine" timestamp with time zone NOT NULL,
	"tutto_il_giorno" boolean DEFAULT false NOT NULL,
	"oggetto" text,
	"luogo" text,
	"stato" "stato_impegno" NOT NULL,
	"organizzatore" text,
	"contesto" "contesto" NOT NULL,
	"aggiornato" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "impegni_calendario_fonte_id_pk" PRIMARY KEY("fonte","id")
);
--> statement-breakpoint
CREATE TABLE "sincronie_calendario" (
	"fonte" "fonte_calendario" PRIMARY KEY NOT NULL,
	"generato" timestamp with time zone NOT NULL,
	"ricevuto" timestamp with time zone NOT NULL,
	"dal" timestamp with time zone NOT NULL,
	"al" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "impegni_periodo" ON "impegni_calendario" USING btree ("inizio","fine");