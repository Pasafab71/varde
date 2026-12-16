import { describe, it, expect } from 'vitest';
import { contestoDellaFonte, eLaPersona, fonteDelContesto, titoloDellaVoce, vociDaSmistare, type VoceInbox } from './inbox';
import { IMPOSTAZIONI_PREDEFINITE } from './impostazioni';
import { vistaBarra, vistaInbox, type DatiContesto } from './risposte';
import { scheda } from './test/fixture';

const voce = (dati: Partial<VoceInbox>): VoceInbox => ({
  id: 'v', contesto: 'lavoro', fonte: 'outlook', messageId: null, threadId: null, mittenteNome: null, mittenteEmail: null, dataMail: null,
  oggetto: null, richiesta: 'Ci confermate entro venerdì?', tipo: 'da_rispondere', propostaSchedaId: null, propostaAreaId: null,
  propostaTitolo: null, propostaScadenza: null, propostaPianificata: null, riferimento: null, casella: null, stato: 'da_smistare', rientro: null,
  dispositivo: null, riunioneId: null, motivo: null, creataAt: '2026-11-17T08:00:00Z', ...dati,
});

describe('Inbox', () => {
  it('la posta decide il contesto', () => {
    expect(contestoDellaFonte('outlook')).toBe('lavoro');
    expect(contestoDellaFonte('gmail')).toBe('personale');
    expect(fonteDelContesto('personale')).toBe('gmail');
  });

  it('il titolo dell\'attività: quello proposto, poi l\'oggetto, poi la richiesta', () => {
    expect(titoloDellaVoce({ propostaTitolo: 'Preparare le slide', oggetto: 'Materiale', richiesta: 'x' })).toBe('Preparare le slide');
    expect(titoloDellaVoce({ propostaTitolo: null, oggetto: 'Proroga termini', richiesta: 'x' })).toBe('Proroga termini');
    expect(titoloDellaVoce({ propostaTitolo: '', oggetto: null, richiesta: 'Chiedere il preventivo' })).toBe('Chiedere il preventivo');
    expect(titoloDellaVoce({ propostaTitolo: null, oggetto: null, richiesta: 'a'.repeat(300) }).length).toBe(198);
  });

  it('le voci da smistare in ordine di arrivo', () => {
    const v = vociDaSmistare([voce({ id: 'b', creataAt: '2026-11-17T09:00:00Z' }), voce({ id: 'a' }), voce({ id: 'c', stato: 'smistata' })]);
    expect(v.map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('chi risponde nel thread è la persona: per indirizzo, o per nome imparando l\'indirizzo', () => {
    expect(eLaPersona({ nome: 'Marco Bianchi', email: ['m.bianchi@nordlab.example'] }, { email: 'M.Bianchi@nordlab.example' })).toEqual({ stessa: true, impara: null });
    expect(eLaPersona({ nome: 'Marco Bianchi', email: ['m.bianchi@nordlab.example'] }, { nome: 'Marco Bianchi', email: 'altro@x.it' })).toEqual({ stessa: false, impara: null });
    expect(eLaPersona({ nome: 'Marco Bianchi', email: [] }, { nome: 'marco bianchi', email: 'M.B@x.it' })).toEqual({ stessa: true, impara: 'm.b@x.it' });
    expect(eLaPersona({ nome: 'Marco Bianchi', email: [] }, { nome: 'Giulia', email: 'g@x.it' })).toEqual({ stessa: false, impara: null });
  });

  it('la vista: proposta risolta, conteggio nella barra', () => {
    const s = scheda({ titolo: 'Rinnovo Cliente Beta' });
    const chiusa = scheda({ titolo: 'Vecchia', stato: 'chiusa' });
    const dati: DatiContesto = {
      contesto: 'lavoro', aree: [], schede: [s, chiusa], attivita: [], persone: [], ricorrenze: [],
      voci: [voce({ id: 'a', propostaSchedaId: s.id }), voce({ id: 'b', propostaSchedaId: chiusa.id, creataAt: '2026-11-17T09:00:00Z' })],
      progetti: [], riunioni: [], serie: [],
    };
    const g = { oggi: '2026-11-17', imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome' };
    const v = vistaInbox(dati, g, '2026-11-17T12:00:00Z', 'outlook');
    expect(v.voci.map((x) => x.proposta.scheda?.titolo ?? null)).toEqual(['Rinnovo Cliente Beta', null]);
    expect(v.totale).toBe(2);
    expect(vistaBarra(dati, g).conteggi.inbox).toBe(2);
  });
});
