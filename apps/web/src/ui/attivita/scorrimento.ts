// Lo scorrimento verso sinistra di una riga, sull'iPhone (analisi funzionale, «iPhone»): sotto la
// riga compaiono «Domani» e «Scegli giorno…». Un movimento più verticale che orizzontale è lo
// scorrimento della vista e non tocca la riga. La riga resta aperta finché si tocca altrove.

import { useEffect, useRef, useState, type TouchEvent } from 'react';

/** Quanto si apre la riga: la larghezza dei due comandi. */
export const LARGHEZZA_AZIONI = 200;

export function useScorrimento(abilitato: boolean) {
  const [spostamento, setSpostamento] = useState(0);
  const [attivo, setAttivo] = useState(false);
  const [trascina, setTrascina] = useState(false);
  const cornice = useRef<HTMLDivElement>(null);
  const inizio = useRef<{ x: number; y: number; base: number; direzione: 'orizzontale' | 'verticale' | null } | null>(null);
  const aperta = spostamento === -LARGHEZZA_AZIONI;

  const chiudi = () => {
    setSpostamento(0);
    setTrascina(false);
    // I comandi spariscono dopo la chiusura, quando la riga è tornata al suo posto.
    window.setTimeout(() => setAttivo(false), 200);
  };

  // Un tocco fuori dalla riga aperta la chiude.
  useEffect(() => {
    if (!aperta) return;
    const fuori = (e: Event) => {
      if (!cornice.current?.contains(e.target as Node) && !(e.target as Element).closest?.('.scelta-giorno')) chiudi();
    };
    document.addEventListener('touchstart', fuori);
    return () => document.removeEventListener('touchstart', fuori);
  }, [aperta]);

  const gestori = abilitato ? {
    onTouchStart: (e: TouchEvent) => {
      const t = e.touches[0];
      inizio.current = { x: t.clientX, y: t.clientY, base: spostamento, direzione: null };
    },
    onTouchMove: (e: TouchEvent) => {
      const s = inizio.current;
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (!s.direzione) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          s.direzione = 'orizzontale';
          setAttivo(true);
          setTrascina(true);
        } else if (Math.abs(dy) > 8) {
          s.direzione = 'verticale';
        }
      }
      if (s.direzione === 'orizzontale') setSpostamento(Math.max(-LARGHEZZA_AZIONI, Math.min(0, s.base + dx)));
    },
    onTouchEnd: () => {
      const s = inizio.current;
      inizio.current = null;
      if (s?.direzione !== 'orizzontale') return;
      setTrascina(false);
      if (spostamento < -LARGHEZZA_AZIONI / 2) setSpostamento(-LARGHEZZA_AZIONI);
      else chiudi();
    },
  } : {};

  return { cornice, spostamento, attivo, trascina, aperta, chiudi, gestori };
}
