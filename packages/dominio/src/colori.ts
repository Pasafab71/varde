// I colori che appartengono ai DATI, non al tema (design.md §4): quelli delle attività (le vecchie
// schede) e, dal 27 novembre 2026, quelli delle Aree. Stanno qui, nel dominio, perché li usano anche
// l'API (che dà il colore a un'Area nuova) e la migrazione delle Aree esistenti. La web app li prende
// da `apps/web/src/ui/coloriDato.ts`, che li riesporta.
//
// Sono valori che finiscono in stili inline sopra dati dell'utente, quindi non passano dai token e
// non cambiano col tema.
//
// Dal 1° dicembre 2026 i colori sono 32 (richiesta di Fabrizio: mancavano il giallo, il celeste e
// altri colori comuni). Ci sono ancora tutti i 12 di prima, con gli stessi valori, così le attività e
// le Aree che li hanno restano uguali. Quello che prima si chiamava «rosso» adesso è «rosso scuro».
// I colori chiari (giallo, celeste, pesca…) sul fondo bianco del tema chiaro si vedono meno: sono
// una scelta di Fabrizio, e restano riconoscibili per la tinta.

export interface ColoreTavolozza {
  colore: string;
  /** Il nome che legge chi usa un lettore di schermo, e quello che si usa parlandone. */
  nome: string;
}

/** I colori nell'ordine in cui si mostrano: per tinta, dai rossi ai grigi, otto per riga. */
export const COLORI: readonly ColoreTavolozza[] = [
  { colore: '#9f1239', nome: 'bordeaux' },
  { colore: '#b91c1c', nome: 'rosso scuro' },
  { colore: '#ef4444', nome: 'rosso' },
  { colore: '#fda4af', nome: 'salmone' },
  { colore: '#c2410c', nome: 'arancio' },
  { colore: '#f97316', nome: 'arancione' },
  { colore: '#fdba74', nome: 'pesca' },
  { colore: '#92400e', nome: 'marrone' },

  { colore: '#a16207', nome: 'ocra' },
  { colore: '#d4a373', nome: 'sabbia' },
  { colore: '#eab308', nome: 'giallo' },
  { colore: '#84cc16', nome: 'lime' },
  { colore: '#4d7c0f', nome: 'oliva' },
  { colore: '#15803d', nome: 'verde' },
  { colore: '#4ade80', nome: 'verde chiaro' },
  { colore: '#166534', nome: 'verde bosco' },

  { colore: '#0d9488', nome: 'verde acqua' },
  { colore: '#2dd4bf', nome: 'acquamarina' },
  { colore: '#0e7490', nome: 'ottanio' },
  { colore: '#7dd3fc', nome: 'celeste' },
  { colore: '#0ea5e9', nome: 'azzurro' },
  { colore: '#0369a1', nome: 'azzurro scuro' },
  { colore: '#2f68c4', nome: 'blu' },
  { colore: '#1e40af', nome: 'blu notte' },

  { colore: '#7c3aed', nome: 'viola' },
  { colore: '#a78bfa', nome: 'lilla' },
  { colore: '#a21caf', nome: 'fucsia' },
  { colore: '#be185d', nome: 'magenta' },
  { colore: '#ec4899', nome: 'rosa' },
  { colore: '#94a3b8', nome: 'grigio' },
  { colore: '#475569', nome: 'ardesia' },
  { colore: '#57534e', nome: 'talpa' },
];

/** I valori dei colori, nell'ordine in cui si mostrano. */
export const TAVOLOZZA: readonly string[] = COLORI.map((c) => c.colore);

/**
 * L'ordine in cui si propongono i colori alle attività e alle Aree nuove. Prima i 12 di prima, nel loro
 * ordine di prima, così le Aree e le attività nuove continuano la rotazione di sempre. Poi gli altri,
 * alternando tinte lontane, così due nuove vicine non si somigliano.
 */
export const ORDINE_ROTAZIONE: readonly string[] = [
  '#2f68c4', '#15803d', '#c2410c', '#0e7490', '#a16207', '#be185d', '#7c3aed', '#b91c1c', '#4d7c0f', '#0369a1', '#92400e', '#475569',
  '#eab308', '#7dd3fc', '#ec4899', '#4ade80', '#f97316', '#a78bfa', '#ef4444', '#2dd4bf', '#d4a373', '#1e40af',
  '#a21caf', '#84cc16', '#fda4af', '#0d9488', '#9f1239', '#0ea5e9', '#fdba74', '#166534', '#94a3b8', '#57534e',
];

/** Il colore di una scheda o di un'Area che non ne ha uno. */
export const COLORE_RIPIEGO = '#64748b';

/** Il colore proposto per una scheda o un'Area nuova: a rotazione, così due vicine sono diverse. */
export function coloreARotazione(quanteEsistono: number): string {
  return ORDINE_ROTAZIONE[quanteEsistono % ORDINE_ROTAZIONE.length];
}

/** Il nome di un colore della tavolozza, o null se non è della tavolozza. */
export function nomeColore(colore: string): string | null {
  return COLORI.find((c) => c.colore === colore.toLowerCase())?.nome ?? null;
}
