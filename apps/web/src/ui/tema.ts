// Il tema chiaro o scuro.
//
// L'attributo `data-tema` sulla radice porta il tema risolto (`chiaro` o `scuro`): i token del tema
// scuro stanno in un solo blocco CSS, `:root[data-tema="scuro"]`. Per ora il tema segue quello del
// sistema e cambia insieme a lui, anche ad app aperta. La scelta manuale arriverà con le
// Impostazioni. index.html imposta l'attributo prima del primo disegno, così non c'è il lampo.

const QUERY_SCURO = '(prefers-color-scheme: dark)';

export function seguiTemaDiSistema(): () => void {
  const mq = window.matchMedia(QUERY_SCURO);
  const applica = () => {
    document.documentElement.dataset.tema = mq.matches ? 'scuro' : 'chiaro';
  };
  applica();
  mq.addEventListener('change', applica);
  return () => mq.removeEventListener('change', applica);
}
