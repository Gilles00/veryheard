import { env } from './env';

/** Runs once before the server takes requests: a missing or invalid variable stops it (names only, no values). */
export function register(): void {
  env.parse();
}
