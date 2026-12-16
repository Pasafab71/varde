// L'avvio del pannello «Invia a Varde» (pannello.html, qui accanto). È una build a parte, con tutti i suoi
// file sotto /outlook/: quel percorso sta fuori da Cloudflare Access, /assets/ no.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Gli stessi caratteri e lo stesso foglio di stile dell'app, più le regole del pannello.
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '../src/styles.css';
import '../src/outlook/pannello.css';
import { seguiTemaDiSistema } from '../src/ui/tema';
import { Pannello } from '../src/outlook/Pannello';

seguiTemaDiSistema();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Pannello />
  </StrictMode>,
);
