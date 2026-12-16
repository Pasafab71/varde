// Montaggio della finestra dello storico: che si apra sull'ultima versione, che mostri il grassetto
// come grassetto e che Esc la chiuda.

import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FinestraVersioni } from './FinestraVersioni';
import { NOTE_VERSIONI } from './noteVersioni';

describe('finestra dello storico delle versioni', () => {
  it('si apre sull\'ultima versione, segnata come quella in uso', () => {
    render(<FinestraVersioni versioneCorrente={NOTE_VERSIONI[0].versione} onChiudi={() => {}} />);
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe(NOTE_VERSIONI[0].titolo);
    expect(screen.getByText(/è la versione in uso/)).toBeTruthy();
    const voci = [...document.querySelectorAll('.ver-voce .ver-num')].map((e) => e.textContent);
    expect(voci).toEqual(NOTE_VERSIONI.map((n) => n.versione));
  });

  it('il grassetto delle note si vede come grassetto, non come asterischi', () => {
    render(<FinestraVersioni versioneCorrente={NOTE_VERSIONI[0].versione} onChiudi={() => {}} />);
    const note = document.querySelector('.ver-note')!;
    expect(note.textContent).not.toMatch(/\*\*/);
    expect(note.querySelectorAll('li strong').length).toBeGreaterThan(0);
  });

  it('Esc chiude la finestra', () => {
    let chiusa = false;
    render(<FinestraVersioni versioneCorrente={NOTE_VERSIONI[0].versione} onChiudi={() => { chiusa = true; }} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(chiusa).toBe(true);
  });
});
