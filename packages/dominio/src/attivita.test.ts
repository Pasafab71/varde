import { describe, it, expect } from 'vitest';
import { mostraRinvii, rinviaA, rinvioNotturno } from './attivita';
import { attivita } from './test/fixture';

describe('rinvio notturno', () => {
  it('in settimana, le attività rimaste indietro passano a oggi con un rinvio in più', () => {
    const a = attivita({ pianificataIl: '2026-11-16', rinvii: 1 });
    expect(rinvioNotturno([a], '2026-11-17').rinviate).toEqual([{ id: a.id, pianificataIl: '2026-11-17', rinvii: 2 }]);
  });

  it('un\'attività indietro di più giorni conta comunque un solo rinvio', () => {
    const a = attivita({ pianificataIl: '2026-11-12' });
    expect(rinvioNotturno([a], '2026-11-17').rinviate[0]).toMatchObject({ pianificataIl: '2026-11-17', rinvii: 1 });
  });

  it('sabato il Lavoro di venerdì passa a lunedì, il Personale passa a sabato', () => {
    const lavoro = attivita({ contesto: 'lavoro', pianificataIl: '2026-11-20' });
    const personale = attivita({ contesto: 'personale', pianificataIl: '2026-11-20' });
    const { rinviate } = rinvioNotturno([lavoro, personale], '2026-11-21');
    expect(rinviate).toEqual([
      { id: lavoro.id, pianificataIl: '2026-11-23', rinvii: 1 },
      { id: personale.id, pianificataIl: '2026-11-21', rinvii: 1 },
    ]);
  });

  it('nel weekend un\'attività di Lavoro sale di un solo rinvio, non di tre', () => {
    let a = attivita({ contesto: 'lavoro', pianificataIl: '2026-11-20' });
    for (const notte of ['2026-11-21', '2026-11-22', '2026-11-23']) {
      const r = rinvioNotturno([a], notte).rinviate[0];
      if (r) a = { ...a, pianificataIl: r.pianificataIl, rinvii: r.rinvii };
    }
    expect(a).toMatchObject({ pianificataIl: '2026-11-23', rinvii: 1 });
  });

  it('salta anche festivi e ferie', () => {
    const a = attivita({ pianificataIl: '2026-12-07' });
    expect(rinvioNotturno([a], '2026-12-08').rinviate[0].pianificataIl).toBe('2026-12-09');
    expect(rinvioNotturno([a], '2026-12-09', ['2026-12-09']).rinviate[0].pianificataIl).toBe('2026-12-10');
  });

  it('non tocca le fatte, quelle senza data e quelle di oggi o dopo', () => {
    const intatte = [
      attivita({ stato: 'fatta', pianificataIl: '2026-11-16' }),
      attivita({ stato: 'scartata', pianificataIl: '2026-11-16' }),
      attivita({ pianificataIl: null }),
      attivita({ pianificataIl: '2026-11-17' }),
      attivita({ pianificataIl: '2026-11-20' }),
    ];
    expect(rinvioNotturno(intatte, '2026-11-17').rinviate).toEqual([]);
  });

  it('è idempotente: rieseguito lo stesso giorno non cambia niente', () => {
    const a = attivita({ pianificataIl: '2026-11-16' });
    const r = rinvioNotturno([a], '2026-11-17').rinviate[0];
    expect(rinvioNotturno([{ ...a, ...r }], '2026-11-17').rinviate).toEqual([]);
  });

  it('azzera Prima di tutto dei giorni passati e lascia quello di oggi', () => {
    const ieri = attivita({ primaDiTutto: 1, primaDiTuttoIl: '2026-11-16' });
    const oggi = attivita({ primaDiTutto: 2, primaDiTuttoIl: '2026-11-17' });
    expect(rinvioNotturno([ieri, oggi], '2026-11-17').primaDiTuttoAzzerate).toEqual([ieri.id]);
  });
});

describe('rinvio manuale', () => {
  const oggi = '2026-11-17';

  it('una data successiva conta come rinvio', () => {
    expect(rinviaA(attivita({ pianificataIl: oggi, rinvii: 1 }), '2026-11-18', oggi)).toMatchObject({ pianificataIl: '2026-11-18', rinvii: 2 });
  });

  it('una data precedente o uguale non conta', () => {
    expect(rinviaA(attivita({ pianificataIl: '2026-11-20', rinvii: 1 }), '2026-11-18', oggi).rinvii).toBe(1);
    expect(rinviaA(attivita({ pianificataIl: oggi, rinvii: 1 }), oggi, oggi).rinvii).toBe(1);
  });

  it('dare una data a un\'attività che non l\'aveva non è un rinvio', () => {
    expect(rinviaA(attivita({ pianificataIl: null }), '2026-11-20', oggi).rinvii).toBe(0);
  });

  it('rinviata a un altro giorno, lascia il posto in Prima di tutto; per oggi lo tiene', () => {
    const a = attivita({ pianificataIl: oggi, primaDiTutto: 2, primaDiTuttoIl: oggi });
    expect(rinviaA(a, '2026-11-18', oggi)).toMatchObject({ primaDiTutto: null, primaDiTuttoIl: null });
    expect(rinviaA(a, oggi, oggi)).toMatchObject({ primaDiTutto: 2, primaDiTuttoIl: oggi });
  });

  it('«rinviata N volte» si mostra da 2 in su', () => {
    expect(mostraRinvii({ rinvii: 1 })).toBe(false);
    expect(mostraRinvii({ rinvii: 2 })).toBe(true);
  });
});
