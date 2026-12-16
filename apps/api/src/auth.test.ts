// La verifica del JWT e le regole di accesso, senza HTTP.
import { describe, it, expect, beforeAll } from 'vitest';
import { generateKeyPair, SignJWT } from 'jose';
import { autorizza, identitaDaJwt, tokenDaRichiesta } from './auth';
import { AUD, EMAIL, TEAM, TOKEN_GIRO, configurazioneDiProva, creaFirmatario, type Firmatario } from './test/accesso';

let f: Firmatario;
beforeAll(async () => {
  f = await creaFirmatario();
});

const verifica = (token: string) => identitaDaJwt(token, { teamDomain: TEAM, aud: AUD, chiavi: f.chiavi });

describe('identitaDaJwt', () => {
  it('una persona è riconosciuta dall\'email, scritta in minuscolo', async () => {
    expect(await verifica(await f.firma({ email: 'Fabrizio@Prova.it' }))).toEqual({ tipo: 'persona', email: 'fabrizio@prova.it' });
  });

  it('un service token non ha email: porta common_name, cioè il Client ID', async () => {
    expect(await verifica(await f.firma({ common_name: TOKEN_GIRO, sub: '' }))).toEqual({ tipo: 'servizio', clientId: TOKEN_GIRO });
  });

  it('una persona resta una persona anche se il JWT porta altro', async () => {
    expect(await verifica(await f.firma({ email: EMAIL, common_name: 'x' }))).toEqual({ tipo: 'persona', email: EMAIL });
  });

  it('rifiuta un JWT emesso per un\'altra applicazione del team', async () => {
    await expect(verifica(await f.firma({ email: EMAIL }, { aud: 'aud-di-fjorden' }))).rejects.toThrow();
  });

  it('rifiuta un issuer diverso dal team', async () => {
    await expect(verifica(await f.firma({ email: EMAIL }, { issuer: 'https://altro.cloudflareaccess.com' }))).rejects.toThrow();
  });

  it('rifiuta un token scaduto', async () => {
    await expect(verifica(await f.firma({ email: EMAIL }, { scaduto: true }))).rejects.toThrow();
  });

  it('rifiuta una firma che non viene dalle chiavi del team', async () => {
    const { privateKey: altra } = await generateKeyPair('RS256');
    const token = await new SignJWT({ email: EMAIL })
      .setProtectedHeader({ alg: 'RS256', kid: 'chiave-prova' })
      .setIssuer(`https://${TEAM}`).setAudience(AUD).setIssuedAt().setExpirationTime('1h')
      .sign(altra);
    await expect(verifica(token)).rejects.toThrow();
  });

  it('senza email né common_name non entra nessuno', async () => {
    await expect(verifica(await f.firma({}))).rejects.toThrow(/common_name/);
  });
});

describe('tokenDaRichiesta', () => {
  it('legge l\'header di Access', () => {
    expect(tokenDaRichiesta({ 'cf-access-jwt-assertion': 'abc' })).toBe('abc');
  });

  it('se manca l\'header, legge il cookie CF_Authorization', () => {
    expect(tokenDaRichiesta({ cookie: 'altro=1; CF_Authorization=xyz; ancora=2' })).toBe('xyz');
  });

  it('senza header né cookie non c\'è token', () => {
    expect(tokenDaRichiesta({ cookie: 'altro=1' })).toBeNull();
  });
});

describe('autorizza', () => {
  const config = configurazioneDiProva();

  it('la persona autorizzata entra ovunque, anche sulle rotte di ingresso', () => {
    expect(autorizza({ tipo: 'persona', email: EMAIL }, '/utente', config)).toEqual({ ammesso: true });
    expect(autorizza({ tipo: 'persona', email: EMAIL }, '/ingresso/stato', config)).toEqual({ ammesso: true });
  });

  it('un\'altra persona non entra', () => {
    expect(autorizza({ tipo: 'persona', email: 'collega@prova.it' }, '/utente', config).ammesso).toBe(false);
  });

  it('un service token ammesso entra solo sulle rotte di ingresso', () => {
    expect(autorizza({ tipo: 'servizio', clientId: TOKEN_GIRO }, '/ingresso/stato', config)).toEqual({ ammesso: true });
    expect(autorizza({ tipo: 'servizio', clientId: TOKEN_GIRO }, '/utente', config).ammesso).toBe(false);
    expect(autorizza({ tipo: 'servizio', clientId: TOKEN_GIRO }, '/ingresso', config).ammesso).toBe(false);
  });

  it('su una rotta che non esiste un service token non entra', () => {
    expect(autorizza({ tipo: 'servizio', clientId: TOKEN_GIRO }, undefined, config).ammesso).toBe(false);
  });

  it('un service token non in elenco non entra, neanche sull\'ingresso', () => {
    expect(autorizza({ tipo: 'servizio', clientId: 'token-di-fjorden.access' }, '/ingresso/stato', config).ammesso).toBe(false);
  });
});
