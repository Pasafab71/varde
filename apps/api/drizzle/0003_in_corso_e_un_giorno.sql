CREATE TYPE "public"."autore_ripresa" AS ENUM('tu', 'claude');--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "riguarda_il" date;--> statement-breakpoint
ALTER TABLE "schede" ADD COLUMN "ripresa_testo" text;--> statement-breakpoint
ALTER TABLE "schede" ADD COLUMN "ripresa_autore" "autore_ripresa";--> statement-breakpoint
ALTER TABLE "schede" ADD COLUMN "ripresa_at" timestamp with time zone;