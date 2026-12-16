// L'iscrizione alle notifiche Web Push di questo dispositivo.
//
// Su iPhone le notifiche funzionano solo con Varde aggiunta alla schermata Home (iOS 16.4 o dopo),
// e il permesso si chiede da un gesto dell'utente: il pulsante «Attiva notifiche». Sul Mac
// funzionano con Varde nel Dock.

import { chiama } from './api';

export type StatoNotifiche = 'non-supportate' | 'solo-da-home' | 'negate' | 'da-attivare' | 'attive';

/** Vero quando Varde è aperta come app (dal Dock o dalla schermata Home), non in una scheda di Safari. */
export function apertaComeApp(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

/** Vero su iPhone e iPad (l'iPad in modalità desktop si presenta come Mac). */
export function eIphone(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent);
}

/** La chiave VAPID (base64url) come la vuole PushManager. */
function chiaveBinaria(base64: string): Uint8Array {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const grezza = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(grezza, (c) => c.charCodeAt(0));
}

async function registrazione(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

export async function statoNotifiche(): Promise<StatoNotifiche> {
  if (!('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) {
    return eIphone() && !apertaComeApp() ? 'solo-da-home' : 'non-supportate';
  }
  if (Notification.permission === 'denied') return 'negate';
  const reg = await registrazione();
  const iscrizione = await reg?.pushManager.getSubscription();
  return iscrizione && Notification.permission === 'granted' ? 'attive' : 'da-attivare';
}

/** «Attiva notifiche»: chiede il permesso, iscrive il dispositivo e lo comunica all'API. */
export async function attivaNotifiche(dispositivo: string): Promise<StatoNotifiche> {
  const permesso = await Notification.requestPermission();
  if (permesso !== 'granted') return permesso === 'denied' ? 'negate' : 'da-attivare';
  const reg = (await registrazione()) ?? (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
  await navigator.serviceWorker.ready;
  const { chiave } = await chiama<{ chiave: string }>('/push/chiave');
  const iscrizione = (await reg.pushManager.getSubscription())
    ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chiaveBinaria(chiave) as BufferSource }));
  await chiama('/push/iscrizione', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...iscrizione.toJSON(), dispositivo }),
  });
  return 'attive';
}

export async function disattivaNotifiche(): Promise<StatoNotifiche> {
  const reg = await registrazione();
  const iscrizione = await reg?.pushManager.getSubscription();
  if (iscrizione) {
    await chiama('/push/iscrizione', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: iscrizione.endpoint }) });
    await iscrizione.unsubscribe();
  }
  return 'da-attivare';
}
