// Il telefono, per le parti che il CSS non basta a nascondere: la vista Agenda della Settimana non
// c'è sull'iPhone (specifica del 30 novembre 2026), quindi lì la Settimana resta a elenco.
//
// La soglia è quella del CSS (design.md §8): sotto i 700 px è il telefono.

import { useEffect, useState } from 'react';

const QUERY = '(max-width: 699px)';

function eTelefono(): boolean {
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
  } catch {
    return false;
  }
}

export function useTelefono(): boolean {
  const [telefono, setTelefono] = useState(eTelefono);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const m = window.matchMedia(QUERY);
    const cambia = () => setTelefono(m.matches);
    m.addEventListener?.('change', cambia);
    return () => m.removeEventListener?.('change', cambia);
  }, []);
  return telefono;
}
