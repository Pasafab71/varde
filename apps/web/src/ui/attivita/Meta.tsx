// I pezzi della riga di un'attività: il chip della scheda e i badge (bozza: .chip, .b).
// Ogni badge porta una parola: il colore non è mai l'unico veicolo (design.md §4).

import { aggiungiGiorni, giorniFra, mostraRinvii, statoDelega, statoScadenza, type CanaleDelega, type Data, type TipoAttesa } from '@todo/dominio';
import type { RigaAttivita } from '../../api';
import { EtichettaPercorso } from '../comuni/Percorso';
import { dataBreve, giornoEOra, giornoMese } from '../formatoData';

/**
 * L'etichetta del posto di un task nelle righe (gerarchia, 1° dicembre 2026): Area › Progetto › Attività,
 * ciascun pezzo solo se c'è, ognuno cliccabile. Un task che non sta da nessuna parte non ha etichetta.
 * `gia` sono gli id dei pezzi che la pagina dice già. Prima era il chip della scheda.
 */
export function ChipScheda({ riga, gia }: { riga: Pick<RigaAttivita, 'percorso'>; gia?: readonly string[] }) {
  return <EtichettaPercorso pezzi={riga.percorso ?? []} gia={gia} />;
}

/**
 * La scadenza nella riga: «scaduto sab 14 nov» in rosso, «scade ven 20 nov» in ambra, lontana in chiaro.
 * `femminile` per un'attività («scaduta»); senza, l'accordo è quello di un task o di un progetto.
 */
export function ScadenzaInRiga({ scadenza, oggi, soglia, femminile }: { scadenza: Data | null; oggi: Data; soglia: number; femminile?: boolean }) {
  const stato = statoScadenza(scadenza, oggi, soglia);
  if (!stato || !scadenza) return null;
  // Sull'iPhone la data senza parole, come nella bozza: «14 nov».
  if (stato === 'scaduta') return <span className="b rosso"><span className="solo-mac">{femminile ? 'scaduta' : 'scaduto'} {dataBreve(scadenza)}</span><span className="solo-telefono">{giornoMese(scadenza)}</span></span>;
  if (stato === 'vicina') return <span className="b avv"><span className="solo-mac">scade {dataBreve(scadenza)}</span><span className="solo-telefono">{giornoMese(scadenza)}</span></span>;
  return <span className="solo-mac">scade {dataBreve(scadenza)}</span>;
}

/** La scadenza in una cella di tabella: solo la data, con il badge se è passata o vicina. */
export function ScadenzaInCella({ scadenza, oggi, soglia }: { scadenza: Data | null; oggi: Data; soglia: number }) {
  const stato = statoScadenza(scadenza, oggi, soglia);
  if (!stato || !scadenza) return null;
  if (stato === 'scaduta') return <span className="b rosso">{dataBreve(scadenza)}</span>;
  if (stato === 'vicina') return <span className="b avv">{dataBreve(scadenza)}</span>;
  return <>{dataBreve(scadenza)}</>;
}

/** «rinviato N volte», da 2 in su. */
export function Rinvii({ rinvii }: { rinvii: number }) {
  return mostraRinvii({ rinvii }) ? <span className="b avv">rinviato {rinvii} volte</span> : null;
}

export const CANALE_IN_RIGA: Record<CanaleDelega, string> = { mail: 'mail', teams: 'Teams', voce: 'a voce', altro: 'altro' };

/**
 * Le parole di un'attività che aspetta una persona. Una delega la fa la persona. Un'attesa («Metti in
 * attesa…», 24 novembre 2026) è un task che Fabrizio ha già fatto per la sua parte: aspetta la
 * risposta per andare avanti. Le regole sono le stesse, cambiano solo le parole.
 */
export const PAROLE_ATTESA: Record<TipoAttesa, {
  /** Il badge del task nella scheda e la testata del dettaglio. */
  stato: string;
  /** L'inizio della meta, prima del nome: «delegato a» Marco, «aspetti la risposta di» Legal. */
  aChi: string;
  /** «il 12 nov» per una delega, «dal 24 nov» per un'attesa. */
  dal: string;
  persona: string;
  giorno: string;
  comando: string;
  modifica: string;
  togli: string;
}> = {
  delega: {
    stato: 'delegato', aChi: 'delegato a', dal: 'il', persona: 'Delegato a', giorno: 'Delegato il',
    comando: 'Delega…', modifica: 'Modifica la delega…', togli: 'Ripresa in carico',
  },
  risposta: {
    stato: 'in attesa', aChi: 'aspetti la risposta di', dal: 'dal', persona: 'Chi deve rispondere', giorno: 'In attesa dal',
    comando: 'Metti in attesa…', modifica: 'Modifica l\'attesa…', togli: 'Togli dall\'attesa',
  },
};

/** «risposta arrivata ieri», «oggi», oppure «il 12 nov». */
function quandoRisposta(il: Data, oggi: Data): string {
  if (il === oggi) return 'oggi';
  if (il === aggiungiGiorni(oggi, -1)) return 'ieri';
  return `il ${giornoMese(il)}`;
}

const giorniTesto = (n: number) => `${n} ${n === 1 ? 'giorno' : 'giorni'}`;
/** «da 6 giorni», oppure «da oggi» per una delega appena fatta. */
const daQuanto = (n: number) => (n === 0 ? 'da oggi' : `da ${giorniTesto(n)}`);

/**
 * Il badge dello stato di una delega (bozza: In attesa, colonna Stato). `breve` toglie le parole per
 * la riga dell'iPhone («6 giorni»).
 */
export function BadgeDelega({ riga, oggi, conGiorno, breve }: {
  riga: Pick<RigaAttivita, 'delegataIl' | 'sollecitoIl' | 'rispostaArrivataAt'>;
  oggi: Data;
  /** «risposta arrivata ieri» invece di «risposta arrivata». */
  conGiorno?: boolean;
  breve?: boolean;
}) {
  const s = statoDelega(riga, oggi);
  if (s.tipo === 'risposta') return <span className="b ok">risposta arrivata{conGiorno ? ` ${quandoRisposta(s.il, oggi)}` : ''}</span>;
  if (s.tipo === 'nessuna-risposta') return <span className="b avv">{breve ? giorniTesto(s.giorni) : `nessuna risposta ${daQuanto(s.giorni)}`}</span>;
  return <span className="b info">{breve ? giorniTesto(s.giorni) : `in attesa ${daQuanto(s.giorni)}`}</span>;
}

/**
 * La meta di un'attività delegata: «delegata a Marco Bianchi il 12 nov · mail» e lo stato. Per
 * un'attesa: «aspetti la risposta di Legal dal 24 nov · mail».
 */
export function MetaDelega({ riga, oggi }: { riga: RigaAttivita; oggi: Data }) {
  if (!riga.personaId) return null;
  const nome = riga.persona?.nome ?? 'qualcuno';
  const parole = PAROLE_ATTESA[riga.tipoAttesa];
  return (
    <>
      <span className="solo-mac">
        {parole.aChi} <b>{nome}</b>{riga.delegataIl ? ` ${parole.dal} ${giornoMese(riga.delegataIl)}` : ''}{riga.canale ? ` · ${CANALE_IN_RIGA[riga.canale]}` : ''}
      </span>
      <span className="solo-telefono">{nome}</span>
      <span className="solo-mac"><BadgeDelega riga={riga} oggi={oggi} /></span>
      <span className="solo-telefono"><BadgeDelega riga={riga} oggi={oggi} breve /></span>
    </>
  );
}

/**
 * La meta di un task delegato nella scheda: «delegata a Marco il 12 nov · mail · sollecito oggi».
 * Per un'attesa: «aspetti la risposta di Legal dal 24 nov · mail · sollecito ven 27 nov».
 */
export function testoDelegaPasso(riga: RigaAttivita, oggi: Data): string {
  const parole = PAROLE_ATTESA[riga.tipoAttesa];
  const parti = [`${parole.aChi} ${riga.persona?.nome ?? 'qualcuno'}${riga.delegataIl ? ` ${parole.dal} ${giornoMese(riga.delegataIl)}` : ''}`];
  if (riga.canale) parti.push(CANALE_IN_RIGA[riga.canale]);
  if (riga.sollecitoIl) parti.push(`sollecito ${riga.sollecitoIl === oggi ? 'oggi' : dataBreve(riga.sollecitoIl)}`);
  return parti.join(' · ');
}

/** La meta di un'occorrenza: la regola, «da ieri» o «da N giorni», e l'ultima fatta. */
export function MetaRicorrenza({ riga, oggi }: { riga: RigaAttivita; oggi: Data }) {
  if (!riga.ricorrenza) return null;
  const ritardo = riga.pianificataIl && riga.pianificataIl < oggi ? giorniFra(riga.pianificataIl, oggi) : 0;
  return (
    <>
      <span className="b info">{riga.ricorrenza.regola}</span>
      {ritardo > 0 && <span className="b avv">{ritardo === 1 ? 'da ieri' : `da ${ritardo} giorni`}</span>}
      {riga.ricorrenza.dalCompletamento && riga.ricorrenza.ultimaFattaIl && <span>ultima: {dataBreve(riga.ricorrenza.ultimaFattaIl)}</span>}
    </>
  );
}

const ORIGINI_POSTA = { outlook: 'Outlook', gmail: 'Gmail' } as const;

/** «da rispondere» e «Outlook · ricevuta ieri 18:42», per le attività nate da una mail. */
export function MetaPosta({ riga, adesso }: { riga: RigaAttivita; adesso: Date }) {
  const fonte = riga.origine === 'outlook' || riga.origine === 'gmail' ? ORIGINI_POSTA[riga.origine] : null;
  return (
    <>
      {riga.tipoPosta === 'da_rispondere' && <span className="b info">da rispondere</span>}
      {fonte && <span className="solo-mac">{fonte}{riga.postaRicevutaAt ? ` · ricevuta ${giornoEOra(riga.postaRicevutaAt, adesso)}` : ''}</span>}
    </>
  );
}
