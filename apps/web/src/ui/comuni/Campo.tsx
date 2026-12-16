// Un campo con la sua etichetta e lo spazio per l'errore, riservato nel layout: quando l'errore
// compare i campi sotto non si spostano (design.md §7). L'errore sta accanto al campo, mai in un alert.

import type { ReactNode } from 'react';

export function Campo({ id, etichetta, errore, children, largo }: {
  id: string;
  etichetta: string;
  errore?: string | null;
  children: ReactNode;
  largo?: boolean;
}) {
  return (
    <div className={['campo', errore ? 'in-errore' : '', largo ? 'largo' : ''].filter(Boolean).join(' ')}>
      <label htmlFor={id}>{etichetta}</label>
      {children}
      <div className="campo-errore" role={errore ? 'alert' : undefined}>{errore ?? ''}</div>
    </div>
  );
}
