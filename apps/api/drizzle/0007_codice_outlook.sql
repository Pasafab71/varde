CREATE TABLE "codice_outlook" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"impronta" text NOT NULL,
	"creata_at" timestamp with time zone DEFAULT now() NOT NULL
);
