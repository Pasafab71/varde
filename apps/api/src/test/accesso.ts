// Attrezzi per provare l'accesso senza Cloudflare: una coppia di chiavi locale, un JWKS locale e
// JWT firmati come li firma il team Access. Il percorso di verifica è lo stesso della produzione.
import { generateKeyPair, exportJWK, SignJWT, createLocalJWKSet, type JWTVerifyGetKey, type CryptoKey } from 'jose';
import type { Configurazione } from '../configurazione';

export const TEAM = 'squadra-prova.cloudflareaccess.com';
export const AUD = 'aud-di-varde';
export const EMAIL = 'fabrizio@prova.it';
export const TOKEN_GIRO = 'giro-posta.access';

const KID = 'chiave-prova';

export interface Firmatario {
  chiavi: JWTVerifyGetKey;
  firma: (claims: Record<string, unknown>, opzioni?: { issuer?: string; aud?: string; scaduto?: boolean }) => Promise<string>;
}

export async function creaFirmatario(): Promise<Firmatario> {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const pubblica = { ...(await exportJWK(publicKey)), kid: KID, alg: 'RS256', use: 'sig' };
  const chiavi = createLocalJWKSet({ keys: [pubblica] });
  return { chiavi, firma: (claims, opzioni = {}) => firma(privateKey, claims, opzioni) };
}

function firma(
  chiave: CryptoKey,
  claims: Record<string, unknown>,
  opzioni: { issuer?: string; aud?: string; scaduto?: boolean },
): Promise<string> {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: KID })
    .setIssuer(opzioni.issuer ?? `https://${TEAM}`)
    .setAudience(opzioni.aud ?? AUD)
    .setIssuedAt()
    .setExpirationTime(opzioni.scaduto ? '-1h' : '1h')
    .sign(chiave);
}

export function configurazioneDiProva(modifiche: Partial<Configurazione> = {}): Configurazione {
  return {
    databaseUrl: process.env.DATABASE_URL ?? 'postgres://varde:varde@localhost:5433/varde',
    porta: 0,
    utenteEmail: EMAIL,
    accessTeamDomain: TEAM,
    accessAud: AUD,
    serviceTokenIds: [TOKEN_GIRO],
    authDevBypass: false,
    fuso: 'Europe/Rome',
    vapid: null,
    vapidSubject: 'mailto:fabrizio@esempio.it',
    ...modifiche,
  };
}
