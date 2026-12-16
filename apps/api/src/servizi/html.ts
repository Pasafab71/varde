// La pulizia dell'HTML di resoconti e minute (specifica del 27 novembre 2026, «Ingresso»).
//
// Il resoconto e la minuta arrivano da Claude, e la minuta si modifica anche nell'app. Prima di
// salvarli si tengono solo i tag di un elenco chiuso (titoli, paragrafi, a capo, elenchi, grassetto,
// corsivo, citazioni, tabelle, link https) e nessun attributo di stile o di script. Così l'app può
// mostrarli com'erano senza che un testo esegua codice.

import sanitizeHtml from 'sanitize-html';

const TAG = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br',
  'ul', 'ol', 'li',
  'strong', 'b', 'em', 'i',
  'blockquote',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'a',
];

const OPZIONI: sanitizeHtml.IOptions = {
  allowedTags: TAG,
  allowedAttributes: { a: ['href', 'target', 'rel'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'] },
  // Solo link https: niente javascript:, data:, mailto: o indirizzi relativi.
  allowedSchemes: ['https'],
  allowedSchemesByTag: {},
  allowedSchemesAppliedToAttributes: ['href'],
  allowProtocolRelative: false,
  // Il testo di script e stili si butta, non si tiene come testo.
  nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'title', 'head'],
  disallowedTagsMode: 'discard',
  // Un link si apre in un'altra scheda del browser, senza dire da dove arriva.
  transformTags: {
    a: (_tag, attribs) => {
      const nessuno: sanitizeHtml.Attributes = {};
      return { tagName: 'a', attribs: /^https:\/\//i.test(attribs.href ?? '') ? { href: attribs.href, target: '_blank', rel: 'noreferrer' } : nessuno };
    },
  },
  exclusiveFilter: (frame) => frame.tag === 'a' && !frame.attribs.href && !frame.text.trim(),
};

/** L'HTML con i soli tag ammessi, senza stili, script e attributi `on…`. */
export function pulisciHtml(html: string): string {
  return sanitizeHtml(html, OPZIONI).trim();
}
