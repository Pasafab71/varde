// La configurazione dell'API, letta dall'ambiente.
//
// In sviluppo le variabili stanno in apps/api/.env (vedi .env.example): le carica index.ts prima di
// chiamare `leggiConfigurazione`. I test costruiscono la configurazione a mano, così non dipendono
// dal file .env di chi li esegue.

export interface Configurazione {
  databaseUrl: string;
  porta: number;
  /** L'unica persona che può usare l'app (minuscolo). */
  utenteEmail: string;
  /** Il dominio del team Cloudflare Access: da qui si scaricano le chiavi e si ricava l'issuer. */
  accessTeamDomain: string;
  /** L'AUD dell'applicazione Access di Varde: un JWT emesso per un'altra applicazione non entra. */
  accessAud: string;
  /** I Client ID dei service token ammessi, solo sulle rotte /ingresso/*. */
  serviceTokenIds: string[];
  /** Solo in locale: salta la verifica del JWT (vedi auth.ts). */
  authDevBypass: boolean;
  /** Il fuso di tutte le regole, indipendente da quello del server. */
  fuso: string;
  /**
   * Le chiavi VAPID del Web Push. Facoltative: senza, l'API le genera al primo avvio e le conserva
   * nel database. Il subject è l'indirizzo che i servizi di push usano per un contatto.
   */
  vapid: { pubblica: string; privata: string } | null;
  vapidSubject: string;
}

export function leggiConfigurazione(env: NodeJS.ProcessEnv = process.env): Configurazione {
  const authDevBypass = env.AUTH_DEV_BYPASS === '1';

  /** Una variabile che in produzione non può mancare. In sviluppo, col bypass, vale il ripiego. */
  function obbligatoria(nome: string, ripiegoInSviluppo: string): string {
    const valore = env[nome]?.trim();
    if (valore) return valore;
    if (authDevBypass) return ripiegoInSviluppo;
    throw new Error(`Variabile d'ambiente mancante: ${nome}`);
  }

  const databaseUrl = env.DATABASE_URL?.trim();
  if (!databaseUrl) throw new Error("Variabile d'ambiente mancante: DATABASE_URL");

  const utenteEmail = obbligatoria('UTENTE_EMAIL', env.DEV_UTENTE_EMAIL ?? 'dev@varde.local').toLowerCase();

  return {
    databaseUrl,
    porta: Number(env.PORT ?? 3002),
    utenteEmail,
    // Il team Access di chi installa Varde (per esempio «mioteam.cloudflareaccess.com»). In sviluppo,
    // col bypass, il JWT non si verifica e il team non serve.
    accessTeamDomain: obbligatoria('ACCESS_TEAM_DOMAIN', 'sviluppo.cloudflareaccess.com'),
    // ⚠️ In produzione l'AUD è obbligatorio. Senza, l'API accetterebbe anche i JWT emessi per le
    // altre applicazioni dello stesso team, compresi i loro service token.
    accessAud: obbligatoria('ACCESS_AUD', ''),
    serviceTokenIds: (env.SERVICE_TOKEN_IDS ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
    authDevBypass,
    fuso: env.FUSO?.trim() || 'Europe/Rome',
    vapid: env.VAPID_PUBLIC_KEY?.trim() && env.VAPID_PRIVATE_KEY?.trim()
      ? { pubblica: env.VAPID_PUBLIC_KEY.trim(), privata: env.VAPID_PRIVATE_KEY.trim() }
      : null,
    // Il contatto che i servizi di push vedono: se non è scritto, l'email di chi usa Varde.
    vapidSubject: env.VAPID_SUBJECT?.trim() || `mailto:${utenteEmail}`,
  };
}
