// Le azioni su un'attività, uguali da ogni vista: segnarla fatta, scartarla, riaprirla, rinviarla,
// modificarla, darle l'ora (Agenda), metterla o toglierla da «Prima di tutto».
//
// Dopo una fatta o una scartata il server dice se proporre la chiusura della scheda: allora si apre
// la finestra della proposta (analisi funzionale, «Chiusura proposta»).

import { useCallback, useMemo } from 'react';
import type { Contesto, Data } from '@todo/dominio';
import { scrivi, type EsitoChiusura } from '../../api';
import { useModifica } from '../../dati';
import { useFinestre } from '../finestre';
import { FinestraChiusura } from '../schede/FinestreScheda';

export function useAzioniAttivita() {
  const modifica = useModifica();
  const { apri, chiudi } = useFinestre();

  const dopoChiusura = useCallback((esito: EsitoChiusura | undefined) => {
    if (esito?.proponiChiusura && esito.scheda) apri(<FinestraChiusura scheda={esito.scheda} onChiudi={chiudi} />);
  }, [apri, chiudi]);

  return useMemo(() => ({
    fatta: async (id: string) => dopoChiusura(await modifica(() => scrivi.fatta(id))),
    scarta: async (id: string) => dopoChiusura(await modifica(() => scrivi.scarta(id))),
    riapri: (id: string) => modifica(() => scrivi.riapri(id)),
    rinvia: (id: string, data: Data) => modifica(() => scrivi.rinvia(id, data)),
    occorrenza: (ricorrenzaId: string, dati: Parameters<typeof scrivi.occorrenza>[1]) => modifica(() => scrivi.occorrenza(ricorrenzaId, dati)),
    modifica: (id: string, dati: Record<string, unknown>) => modifica(() => scrivi.modificaAttivita(id, dati)),
    /** Il giorno e l'ora dall'Agenda: collocare, spostare, allungare, togliere l'ora. */
    orario: (id: string, dati: Parameters<typeof scrivi.orario>[1]) => modifica(() => scrivi.orario(id, dati)),
    primaDiTutto: (contesto: Contesto, ids: string[]) => modifica(() => scrivi.primaDiTutto(contesto, ids)),
    delega: (id: string, dati: Parameters<typeof scrivi.delega>[1]) => modifica(() => scrivi.delega(id, dati)),
    sollecitato: (id: string) => modifica(() => scrivi.sollecitato(id)),
    unGiorno: (id: string, riguardaIl: Data | null = null) => modifica(() => scrivi.unGiorno(id, riguardaIl)),
    ripresaInCarico: (id: string) => modifica(() => scrivi.ripresaInCarico(id)),
  }), [modifica, dopoChiusura]);
}
