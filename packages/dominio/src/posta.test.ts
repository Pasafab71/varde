import { describe, it, expect } from 'vitest';
import {
  idDaLinkOutlook, inFormaRest, linkAppOutlook, linkOutlookWeb, normalizzaMessageId, normalizzaThreadId, richiestaDaCorpo, voceDaOutlook, type MailOutlook,
} from './posta';

describe('forma unica degli identificativi', () => {
  it('il Message-ID sta fra parentesi angolari, con o senza, senza spazi', () => {
    const atteso = '<AM6PR0102MB1234@eurprd01.prod.outlook.com>';
    expect(normalizzaMessageId('<AM6PR0102MB1234@eurprd01.prod.outlook.com>')).toBe(atteso);
    expect(normalizzaMessageId('AM6PR0102MB1234@eurprd01.prod.outlook.com')).toBe(atteso);
    expect(normalizzaMessageId('  < AM6PR0102MB1234@eurprd01.prod.outlook.com >\n')).toBe(atteso);
  });

  it('un identificativo senza @ (Gmail) resta com\'è', () => {
    expect(normalizzaMessageId(' 18c2f4a9b7e1d3c5 ')).toBe('18c2f4a9b7e1d3c5');
  });

  it('gli id di Exchange passano alla forma REST, come fa convertToRestId', () => {
    expect(inFormaRest('AAQkAGI2/TG93+AAA=')).toBe('AAQkAGI2-TG93_AAA=');
    expect(inFormaRest('AAQkAGI2-TG93_AAA=')).toBe('AAQkAGI2-TG93_AAA=');
    // La stessa conversazione dal giro (Graph, REST) e da Office.js (EWS) diventa uguale.
    expect(normalizzaThreadId('AAQkADVh/x+3T==')).toBe(normalizzaThreadId('AAQkADVh-x_3T=='));
    expect(normalizzaThreadId('18c2f4a9b7e1d3c5')).toBe('18c2f4a9b7e1d3c5');
  });

  it('il link che riapre la mail in Outlook sul web', () => {
    expect(linkOutlookWeb('AAMk-AG_I2=')).toBe('https://outlook.office365.com/owa/?ItemID=AAMk-AG_I2%3D&exvsurl=1&viewmodel=ReadMessageItem');
  });

  it('il link che apre la mail nell\'app Outlook, ricavato da quello di Outlook sul web', () => {
    const web = linkOutlookWeb('AAMk-AG_I2=');
    expect(idDaLinkOutlook(web)).toBe('AAMk-AG_I2=');
    expect(linkAppOutlook(web, 'fabrizio@esempio.it')).toBe('ms-outlook://emails/message/AAMk-AG_I2=?account=fabrizio@esempio.it');
    expect(linkAppOutlook(web, null)).toBe('ms-outlook://emails/message/AAMk-AG_I2=');
    // Anche dal link che scrive Graph (webLink), con l'id nella forma EWS.
    expect(linkAppOutlook('https://outlook.office365.com/owa/?ItemID=AAMk%2FAG%2BI2%3D&exvsurl=1&viewmodel=ReadMessageItem'))
      .toBe('ms-outlook://emails/message/AAMk-AG_I2=');
  });

  it('per Gmail e per il percorso di un file non c\'è il link all\'app', () => {
    expect(linkAppOutlook('https://mail.google.com/mail/u/0/#all/18c2f4a9b7e1d3c5')).toBeNull();
    expect(linkAppOutlook('/Users/fabrizio/Library/Mobile Documents/posta/2026-11-16 Proroga.eml')).toBeNull();
    expect(linkAppOutlook('https://outlook.office365.com/owa/?viewmodel=ReadMessageItem')).toBeNull();
  });
});

describe('richiesta dal corpo della mail', () => {
  it('toglie la parte citata di Outlook (riga di trattini bassi e intestazione)', () => {
    const corpo = [
      'Ciao Fabrizio,',
      '',
      'ci confermate entro venerdì se è possibile spostare la consegna al 15 dicembre?',
      '',
      'Grazie',
      'Paolo',
      '',
      '________________________________',
      'Da: Fabrizio <f@nord.example>',
      'Inviato: lunedì 16 novembre 2026 10:00',
      'A: Paolo Neri <p.neri@clientebeta.it>',
      'Oggetto: Proroga termini consegna',
      '',
      'Vi mando il calendario aggiornato.',
    ].join('\r\n');
    expect(richiestaDaCorpo(corpo)).toBe('Ciao Fabrizio,\n\nci confermate entro venerdì se è possibile spostare la consegna al 15 dicembre?\n\nGrazie\nPaolo');
  });

  it('riconosce l\'intestazione senza la riga di trattini, in italiano e in inglese', () => {
    expect(richiestaDaCorpo('Va bene così.\n\nDa: Marco Bianchi\nData: martedì 17 novembre 2026 09:12\nA: Fabrizio\nOggetto: R: Dati')).toBe('Va bene così.');
    expect(richiestaDaCorpo('Sounds good.\n\nFrom: Anna Rossi <a@x.com>\nSent: Tuesday, November 17, 2026 9:12 AM\nTo: Fabrizio')).toBe('Sounds good.');
    expect(richiestaDaCorpo('Ok.\n-----Messaggio originale-----\nDa: X')).toBe('Ok.');
  });

  it('toglie «… ha scritto:» anche spezzato su due righe, e le righe con >', () => {
    expect(richiestaDaCorpo('Perfetto, grazie.\n\nIl giorno lun 16 nov 2026 alle ore 18:42 Paolo Neri <p@x.it>\nha scritto:\n> testo vecchio')).toBe('Perfetto, grazie.');
    expect(richiestaDaCorpo('Fine.\nOn Mon, Nov 16, 2026 at 6:42 PM Paolo <p@x.it> wrote:\n> old')).toBe('Fine.');
    expect(richiestaDaCorpo('Sopra.\n> citato\n> ancora')).toBe('Sopra.');
  });

  it('una riga «Da:» nel testo, senza intestazione dopo, non taglia', () => {
    expect(richiestaDaCorpo('Da: lunedì lavoriamo in sede.\nPortate il badge.')).toBe('Da: lunedì lavoriamo in sede.\nPortate il badge.');
  });

  it('mette in ordine gli spazi: niente righe vuote in fila, spazi non separabili, spazi in fondo', () => {
    expect(richiestaDaCorpo('\n\n  Prima riga  \n\n\n\nSeconda riga\t\n\n')).toBe('Prima riga\n\nSeconda riga');
  });

  it('taglia a circa 600 caratteri, alla fine di una parola, con i puntini', () => {
    const parola = 'consegna ';
    const lungo = parola.repeat(100);
    const r = richiestaDaCorpo(lungo);
    expect(r.length).toBeLessThanOrEqual(601);
    expect(r.endsWith('consegna…')).toBe(true);
    expect(richiestaDaCorpo('a'.repeat(700)).length).toBe(601);
    expect(richiestaDaCorpo('breve')).toBe('breve');
  });
});

describe('voce dal pannello di Outlook', () => {
  const mail: MailOutlook = {
    messageId: 'AM6PR0102MB1234@eurprd01.prod.outlook.com',
    threadId: 'AAQkAGI2/TG93+AAA=',
    mittente: { nome: 'Paolo Neri', email: 'p.neri@clientebeta.it' },
    data: '2026-11-16T17:42:00.000Z',
    oggetto: ' Proroga termini consegna ',
    idRest: 'AAMkAGI2-TG93_AAA=',
    casella: ' fabrizio@esempio.it ',
  };

  it('porta la mail nella forma unica, le scelte e il link per riaprirla', () => {
    expect(voceDaOutlook(mail, { tipo: 'da_rispondere', titolo: ' Rispondere sulla proroga ', richiesta: ' Ci confermate entro venerdì? ', schedaId: 's1', scadenza: '2026-11-20' })).toEqual({
      messageId: '<AM6PR0102MB1234@eurprd01.prod.outlook.com>',
      threadId: 'AAQkAGI2-TG93_AAA=',
      mittente: { nome: 'Paolo Neri', email: 'p.neri@clientebeta.it' },
      data: '2026-11-16T17:42:00.000Z',
      oggetto: 'Proroga termini consegna',
      tipo: 'da_rispondere',
      richiesta: 'Ci confermate entro venerdì?',
      proposta: { scheda: 's1', titolo: 'Rispondere sulla proroga', scadenza: '2026-11-20' },
      riferimento: 'https://outlook.office365.com/owa/?ItemID=AAMkAGI2-TG93_AAA%3D&exvsurl=1&viewmodel=ReadMessageItem',
      casella: 'fabrizio@esempio.it',
    });
  });

  it('attività sciolta, senza titolo né scadenza: la proposta resta vuota', () => {
    const v = voceDaOutlook({ ...mail, threadId: null, mittente: null, data: null, oggetto: '', idRest: null, casella: null }, { tipo: 'da_fare', titolo: '  ', richiesta: 'Testo', schedaId: null, scadenza: null });
    expect(v).toEqual({ messageId: '<AM6PR0102MB1234@eurprd01.prod.outlook.com>', tipo: 'da_fare', richiesta: 'Testo', proposta: {} });
  });
});
