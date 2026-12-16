// Il calendario: date di calendario, festivi italiani, giorni lavorativi.
//
// Una data di calendario è una stringa "YYYY-MM-DD" senza ora e senza fuso (design tecnico: le date
// pianificata, scadenza, sollecito e riguarda il sono `date`). I conti si fanno in UTC, dove un
// giorno è sempre lungo 24 ore: così l'ora legale non sposta mai una data.

export type Data = string;

const FORMATO = /^\d{4}-\d{2}-\d{2}$/;

function aUtc(data: Data): Date {
  const [a, m, g] = data.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, g));
}

function daUtc(d: Date): Data {
  return d.toISOString().slice(0, 10);
}

/** Vero se il valore è una data di calendario esistente ("2026-02-30" no). */
export function eData(valore: unknown): valore is Data {
  return typeof valore === 'string' && FORMATO.test(valore) && daUtc(aUtc(valore)) === valore;
}

export function aggiungiGiorni(data: Data, giorni: number): Data {
  const d = aUtc(data);
  d.setUTCDate(d.getUTCDate() + giorni);
  return daUtc(d);
}

/** Quanti giorni di calendario da `da` ad `a` (negativo se `a` viene prima). */
export function giorniFra(da: Data, a: Data): number {
  return Math.round((aUtc(a).getTime() - aUtc(da).getTime()) / 86_400_000);
}

/** 0 domenica, 1 lunedì … 6 sabato. */
export function giornoDellaSettimana(data: Data): number {
  return aUtc(data).getUTCDay();
}

export function eWeekend(data: Data): boolean {
  const g = giornoDellaSettimana(data);
  return g === 0 || g === 6;
}

/** La domenica di Pasqua (calendario gregoriano, algoritmo anonimo di Meeus/Jones/Butcher). */
export function pasqua(anno: number): Data {
  const a = anno % 19;
  const b = Math.floor(anno / 100);
  const c = anno % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mese = Math.floor((h + l - 7 * m + 114) / 31);
  const giorno = ((h + l - 7 * m + 114) % 31) + 1;
  return `${anno}-${String(mese).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`;
}

/** I festivi fissi, mese e giorno. Il 29 giugno è il patrono di Roma. */
const FESTIVI_FISSI = ['01-01', '01-06', '04-25', '05-01', '06-02', '06-29', '08-15', '11-01', '12-08', '12-25', '12-26'];

const cacheFestivi = new Map<number, Set<Data>>();

/** I festivi italiani di un anno, con Pasqua e Lunedì dell'Angelo e il 29 giugno di Roma. */
export function festiviItaliani(anno: number): Set<Data> {
  let festivi = cacheFestivi.get(anno);
  if (!festivi) {
    const p = pasqua(anno);
    festivi = new Set([...FESTIVI_FISSI.map((mg) => `${anno}-${mg}`), p, aggiungiGiorni(p, 1)]);
    cacheFestivi.set(anno, festivi);
  }
  return festivi;
}

/** I nomi dei festivi fissi, come si scrivono nella testata di un giorno dell'Agenda. */
const NOMI_FESTIVI: Record<string, string> = {
  '01-01': 'Capodanno',
  '01-06': 'Epifania',
  '04-25': 'Liberazione',
  '05-01': 'Festa del lavoro',
  '06-02': 'Festa della Repubblica',
  '06-29': 'Santi Pietro e Paolo',
  '08-15': 'Ferragosto',
  '11-01': 'Ognissanti',
  '12-08': 'Immacolata',
  '12-25': 'Natale',
  '12-26': 'Santo Stefano',
};

/** Il nome del festivo («Immacolata», «Pasqua»), o `null` se il giorno non è festivo. */
export function nomeFestivo(data: Data): string | null {
  if (!eFestivo(data)) return null;
  const p = pasqua(Number(data.slice(0, 4)));
  if (data === p) return 'Pasqua';
  if (data === aggiungiGiorni(p, 1)) return 'Lunedì dell\'Angelo';
  return NOMI_FESTIVI[data.slice(5)] ?? null;
}

export function eFestivo(data: Data): boolean {
  return festiviItaliani(Number(data.slice(0, 4))).has(data);
}

/** Lunedì–venerdì, esclusi i festivi italiani e le ferie impostate. */
export function eLavorativo(data: Data, ferie: readonly Data[] = []): boolean {
  return !eWeekend(data) && !eFestivo(data) && !ferie.includes(data);
}

/** La data stessa se è lavorativa, altrimenti il primo giorno lavorativo dopo. */
export function primoLavorativoDa(data: Data, ferie: readonly Data[] = []): Data {
  let d = data;
  // Un anno intero di ferie sarebbe un errore di dati: il limite evita un ciclo senza fine.
  for (let i = 0; i < 400 && !eLavorativo(d, ferie); i++) d = aggiungiGiorni(d, 1);
  return d;
}

/** Il giorno lavorativo che viene `n` giorni lavorativi dopo `data` (esclusa). */
export function aggiungiGiorniLavorativi(data: Data, n: number, ferie: readonly Data[] = []): Data {
  let d = data;
  for (let contati = 0; contati < n; ) {
    d = aggiungiGiorni(d, 1);
    if (eLavorativo(d, ferie)) contati++;
  }
  return d;
}

/** Quanti giorni lavorativi ci sono dopo `da` fino ad `a` compreso. Zero se `a` non viene dopo. */
export function giorniLavorativiFra(da: Data, a: Data, ferie: readonly Data[] = []): number {
  let n = 0;
  for (let d = aggiungiGiorni(da, 1), i = 0; d <= a && i < 4000; d = aggiungiGiorni(d, 1), i++) if (eLavorativo(d, ferie)) n++;
  return n;
}
