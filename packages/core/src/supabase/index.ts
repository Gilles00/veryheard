// Supabase sessions for the web apps (D-111, D-129, D-221). The session lives in HttpOnly cookies no page script can
// read, so only server code (`proxy.ts`, server components, route handlers) makes this client; there is no browser
// client. Callers pass the request's cookies, which keeps this module free of Next.js.
import { createServerClient, type GetAllCookies, type SetAllCookies } from '@supabase/ssr';

export type WebApp = 'customer' | 'workspace' | 'console';

export interface SessionCookieOptions {
  readonly path: '/';
  readonly httpOnly: true;
  readonly secure: true;
  readonly sameSite: 'lax' | 'strict';
}

/** Every session cookie: never readable by scripts, HTTPS only, `Strict` on the console (D-129). */
export function sessionCookieOptions(app: WebApp): SessionCookieOptions {
  return { path: '/', httpOnly: true, secure: true, sameSite: app === 'console' ? 'strict' : 'lax' };
}

export interface SessionClientOptions {
  readonly app: WebApp;
  /** `NEXT_PUBLIC_SUPABASE_URL`. */
  readonly url: string;
  /** `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; never the secret key (D-128). */
  readonly publishableKey: string;
  /** The request's cookies, and where refreshed ones go (`setAll` also gets the headers to set beside them). */
  readonly cookies: { readonly getAll: GetAllCookies; readonly setAll: SetAllCookies };
  /** Replaces `fetch` for calls to Supabase Auth; tests only. */
  readonly fetch?: typeof fetch;
}

/** A Supabase client for one request. Never share one between requests. */
// The return type is inferred: `createServerClient`'s generics differ from `SupabaseClient`'s defaults.
export function createSessionClient(options: SessionClientOptions) {
  return createServerClient(options.url, options.publishableKey, {
    cookies: options.cookies,
    cookieOptions: sessionCookieOptions(options.app),
    ...(options.fetch ? { global: { fetch: options.fetch } } : {}),
  });
}

export type SessionClient = ReturnType<typeof createSessionClient>;

type CookieToSet = Parameters<SetAllCookies>[0][number];

export interface RefreshedSession {
  /** Cookies the response must set: the refreshed session, or removals when it ended. */
  readonly cookies: readonly CookieToSet[];
  /** Headers `@supabase/ssr` asks for beside them (a response that sets cookies is never cached). */
  readonly headers: Readonly<Record<string, string>>;
}

/**
 * For `proxy.ts`, once per request before anything renders: refreshes the session when it has expired, writes the new
 * cookies into the request (so server code sees them) and returns what the response must carry. It decides nothing
 * about access; server code verifies the token before using it (`@veryheard/core/api/server`).
 */
export async function refreshSession(
  options: Omit<SessionClientOptions, 'cookies'> & {
    readonly request: { getAll(): { name: string; value: string }[]; set(name: string, value: string): unknown };
  },
): Promise<RefreshedSession> {
  const cookies: CookieToSet[] = [];
  const headers: Record<string, string> = {};
  const supabase = createSessionClient({
    ...options,
    cookies: {
      getAll: () => options.request.getAll(),
      setAll: (list, extra) => {
        for (const { name, value } of list) options.request.set(name, value);
        cookies.push(...list);
        Object.assign(headers, extra);
      },
    },
  });
  try {
    await supabase.auth.getClaims();
  } catch {
    // getClaims throws, rather than returning an error, on some malformed tokens; the request goes on unsigned-in.
  }
  return { cookies, headers };
}
