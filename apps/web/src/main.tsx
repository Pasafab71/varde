import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Plus Jakarta Sans self-hosted: i file del carattere viaggiano con l'app, niente Google Fonts.
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import './styles.css';
import App from './app';
import { registraServiceWorker } from './pwa';
import { seguiTemaDiSistema } from './ui/tema';

seguiTemaDiSistema();
registraServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
