ALTER TABLE "aree" ADD COLUMN "colore" text;--> statement-breakpoint
-- Le Aree che c'erano prendono un colore dalla tavolozza delle schede (packages/dominio/src/colori.ts),
-- a rotazione nel loro ordine, contesto per contesto: due Aree vicine hanno colori diversi.
UPDATE "aree" AS a SET "colore" = (ARRAY['#2f68c4','#15803d','#c2410c','#0e7490','#a16207','#be185d','#7c3aed','#b91c1c','#4d7c0f','#0369a1','#92400e','#475569'])[((r.n - 1) % 12) + 1]
FROM (SELECT "id", row_number() OVER (PARTITION BY "contesto" ORDER BY "ordine", "creata_at") AS n FROM "aree") AS r
WHERE a."id" = r."id" AND a."colore" IS NULL;
