CREATE TYPE "public"."tipo_attesa" AS ENUM('delega', 'risposta');--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "tipo_attesa" "tipo_attesa" DEFAULT 'delega' NOT NULL;