// Service worker di Varde: il minimo per l'installazione e per aprire l'app anche senza rete.
//
// Regole, tutte pensate per Cloudflare Access che sta davanti all'app:
// - le chiamate all'API (/api/*) non passano di qui: vanno sempre in rete;
// - le pagine (navigazioni) vanno prima in rete. Se la rete non c'è, si apre l'ultima interfaccia
//   salvata. Una risposta di Access (rinvio al login) passa così com'è e non si salva mai: altrimenti
//   l'app aprirebbe per sempre la pagina di login;
// - gli asset con l'impronta nel nome (/assets/*) non cambiano mai: si prendono dalla cache;
// - il componente per Outlook (/outlook/*) non passa di qui: è un'altra pagina, fuori da Access, e
//   salvarla come /index.html romperebbe l'app.
//
// Per cambiare il comportamento si cambia anche VERSIONE: all'attivazione le cache vecchie si cancellano.

const VERSIONE = 'varde-2';
const CACHE_PAGINE = `${VERSIONE}-pagine`;
const CACHE_ASSET = `${VERSIONE}-asset`;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    (async () => {
      const valide = new Set([CACHE_PAGINE, CACHE_ASSET]);
      for (const nome of await caches.keys()) {
        if (!valide.has(nome)) await caches.delete(nome);
      }
      await self.clients.claim();
    })(),
  );
});

/** Solo le risposte vere dello stesso indirizzo: niente rinvii, niente errori, niente pagine di Access. */
function daSalvare(risposta) {
  return risposta.ok && risposta.type === 'basic' && !risposta.redirected;
}

async function pagina(richiesta) {
  try {
    const risposta = await fetch(richiesta);
    if (daSalvare(risposta)) {
      const cache = await caches.open(CACHE_PAGINE);
      // Una sola interfaccia: ogni indirizzo dell'app è la stessa index.html.
      await cache.put('/index.html', risposta.clone());
    }
    return risposta;
  } catch {
    const salvata = await caches.match('/index.html');
    if (salvata) return salvata;
    throw new Error('Nessuna rete e nessuna interfaccia salvata.');
  }
}

async function asset(richiesta) {
  const salvato = await caches.match(richiesta);
  if (salvato) return salvato;
  const risposta = await fetch(richiesta);
  if (daSalvare(risposta)) {
    const cache = await caches.open(CACHE_ASSET);
    await cache.put(richiesta, risposta.clone());
  }
  return risposta;
}

self.addEventListener('fetch', (evento) => {
  const richiesta = evento.request;
  if (richiesta.method !== 'GET') return;
  const url = new URL(richiesta.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/cdn-cgi/') || url.pathname.startsWith('/outlook/')) return;

  if (richiesta.mode === 'navigate') {
    evento.respondWith(pagina(richiesta));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    evento.respondWith(asset(richiesta));
  }
});

// ---------------------------------------------------------------------------------------------
// Notifiche Web Push (Fase 6). Il server manda {titolo, testo, url}. Le notifiche non hanno
// pulsanti d'azione (Safari non li supporta): toccarle apre l'app sulla vista giusta.

self.addEventListener('push', (evento) => {
  let dati = { titolo: 'Varde', testo: '', url: '/' };
  try {
    dati = { ...dati, ...evento.data.json() };
  } catch {
    if (evento.data) dati.testo = evento.data.text();
  }
  evento.waitUntil(
    self.registration.showNotification(dati.titolo, {
      body: dati.testo,
      icon: '/icone/icona-192.png',
      badge: '/icone/icona-192.png',
      // La stessa etichetta sostituisce la notifica precedente dello stesso tipo, invece di accumularle.
      tag: dati.titolo,
      data: { url: dati.url },
    }),
  );
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const url = new URL(evento.notification.data?.url ?? '/', self.location.origin).href;
  evento.waitUntil(
    (async () => {
      const finestre = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const f of finestre) {
        if (new URL(f.url).origin === self.location.origin) {
          await f.focus();
          if ('navigate' in f) await f.navigate(url);
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
