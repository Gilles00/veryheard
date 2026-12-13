// This app's environment (docs/architecture/environments-and-config.md §3–4, D-216). Validated once at start-up by
// `instrumentation.ts`; list every name in `.env.example`.
import { defineEnv, origin } from '@veryheard/core/env';

export const env = defineEnv({
  server: { API_BASE_URL: origin() },
  public: {},
});
