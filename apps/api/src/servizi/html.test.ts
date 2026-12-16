// La pulizia dell'HTML di resoconti e minute: i casi della specifica (script, stile in linea,
// attributi on…, link javascript:) e quello che deve restare.

import { describe, it, expect } from 'vitest';
import { pulisciHtml } from './html';

describe('pulizia dell\'HTML', () => {
  it('toglie gli script, con il loro testo', () => {
    expect(pulisciHtml('<p>Prima</p><script>alert("x")</script><p>Dopo</p>')).toBe('<p>Prima</p><p>Dopo</p>');
  });

  it('toglie lo stile in linea e i blocchi di stile', () => {
    expect(pulisciHtml('<style>p{color:red}</style><p style="color:red" class="x">Testo</p>')).toBe('<p>Testo</p>');
  });

  it('toglie gli attributi on…', () => {
    expect(pulisciHtml('<p onclick="alert(1)">Clic</p><img src=x onerror="alert(1)">')).toBe('<p>Clic</p>');
  });

  it('toglie i link javascript: e tiene quelli https, che si aprono a parte', () => {
    expect(pulisciHtml('<a href="javascript:alert(1)">trappola</a>')).toBe('<a>trappola</a>');
    expect(pulisciHtml('<a href="http://esempio.it">http</a>')).toBe('<a>http</a>');
    expect(pulisciHtml('<a href="https://esempio.it/a?b=1" title="t">ok</a>'))
      .toBe('<a href="https://esempio.it/a?b=1" target="_blank" rel="noreferrer">ok</a>');
  });

  it('tiene titoli, paragrafi, elenchi, grassetto, corsivo, citazioni e tabelle', () => {
    const html = '<h2>Stato</h2><p><b>Sì</b> e <em>no</em><br>a capo</p><ul><li>uno</li></ul><ol><li>due</li></ol>'
      + '<blockquote>«citazione»</blockquote><table><thead><tr><th>Chi</th></tr></thead><tbody><tr><td colspan="2">Gianni</td></tr></tbody></table>';
    // L'a capo esce nella forma XHTML, che il browser legge uguale.
    expect(pulisciHtml(html)).toBe(html.replace('<br>', '<br />'));
  });

  it('toglie i tag fuori elenco ma ne tiene il testo', () => {
    expect(pulisciHtml('<div><span>Testo</span> <font color="red">rosso</font></div>')).toBe('Testo rosso');
    expect(pulisciHtml('<iframe src="https://x"></iframe><p>ok</p>')).toBe('<p>ok</p>');
  });
});
