import { describe, it, expect } from 'vitest';
import { leggiConfigurazione } from './configurazione';

const base = { DATABASE_URL: 'postgres://x', UTENTE_EMAIL: 'Fabrizio@Prova.it', ACCESS_AUD: 'aud', ACCESS_TEAM_DOMAIN: 'mioteam.cloudflareaccess.com' };

describe('configurazione', () => {
  it('legge i valori e normalizza l\'email', () => {
    const c = leggiConfigurazione({ ...base, SERVICE_TOKEN_IDS: ' a.access , b.access ,' });
    expect(c.utenteEmail).toBe('fabrizio@prova.it');
    expect(c.serviceTokenIds).toEqual(['a.access', 'b.access']);
    expect(c.porta).toBe(3002);
    expect(c.fuso).toBe('Europe/Rome');
    expect(c.authDevBypass).toBe(false);
    expect(c.accessTeamDomain).toBe('mioteam.cloudflareaccess.com');
  });

  it('il contatto delle notifiche è l\'email di chi usa Varde, se VAPID_SUBJECT non c\'è', () => {
    expect(leggiConfigurazione(base).vapidSubject).toBe('mailto:fabrizio@prova.it');
    expect(leggiConfigurazione({ ...base, VAPID_SUBJECT: 'https://varde.example.com' }).vapidSubject).toBe('https://varde.example.com');
  });

  it('in produzione l\'AUD, il team e l\'email sono obbligatori', () => {
    expect(() => leggiConfigurazione({ ...base, ACCESS_AUD: '' })).toThrow(/ACCESS_AUD/);
    expect(() => leggiConfigurazione({ ...base, ACCESS_TEAM_DOMAIN: undefined })).toThrow(/ACCESS_TEAM_DOMAIN/);
    expect(() => leggiConfigurazione({ ...base, UTENTE_EMAIL: undefined })).toThrow(/UTENTE_EMAIL/);
    expect(() => leggiConfigurazione({ ...base, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  it('con il bypass di sviluppo bastano il database e l\'email di sviluppo', () => {
    const c = leggiConfigurazione({ DATABASE_URL: 'postgres://x', AUTH_DEV_BYPASS: '1', DEV_UTENTE_EMAIL: 'dev@prova.it' });
    expect(c.authDevBypass).toBe(true);
    expect(c.utenteEmail).toBe('dev@prova.it');
  });

  it('senza service token configurati non ne entra nessuno', () => {
    expect(leggiConfigurazione(base).serviceTokenIds).toEqual([]);
  });
});
