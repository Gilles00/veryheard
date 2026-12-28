// This app's environment (docs/architecture/environments-and-config.md §3–4, D-216). Validated once at start-up by
// `instrumentation.ts`; list every name in `.env.example`.
import { defineEnv, origin, publishableKey, sentryDsn } from '@veryheard/core/env';

export const env = defineEnv({
  server: { API_BASE_URL: origin() },
  // Read by server code only (D-221): no browser Supabase client uses them.
  public: {
    NEXT_PUBLIC_SUPABASE_URL: origin(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey(),
    // Optional: unset turns Sentry off (D-182, D-233). The browser SDK reads it too.
    NEXT_PUBLIC_SENTRY_DSN: sentryDsn(),
  },
});
