// Preparativi per i test che montano le viste.
//
// Questo file gira per TUTTI i test, anche quelli in Node (le funzioni pure), dove `window` non
// esiste: tutto ciò che tocca il DOM va protetto.

import { afterEach, beforeEach, vi } from 'vitest';

const conDom = typeof window !== 'undefined';

if (conDom) {
  const { cleanup } = await import('@testing-library/react');

  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  // Il tema segue prefers-color-scheme e resta in ascolto dei cambi di sistema.
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;
  }

  // Niente dialoghi nativi nell'app (design.md): se qualcuno li chiama, il test deve fallire.
  for (const nome of ['alert', 'confirm', 'prompt'] as const) {
    window[nome] = (() => {
      throw new Error(`Dialogo nativo «${nome}» chiamato: è vietato (design.md).`);
    }) as never;
  }
}
