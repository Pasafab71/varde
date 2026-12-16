// La registrazione del service worker (public/sw.js). Solo nel build di produzione: in sviluppo una
// cache dell'interfaccia nasconderebbe le modifiche appena salvate.

export function registraServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err: unknown) => {
      console.warn('Service worker non registrato:', err);
    });
  });
}
