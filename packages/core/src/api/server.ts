// `@veryheard/core/api/server`: API calls as the signed-in user, for server code only. Importing this from a client
// component fails the build (`server-only`), so the helper and the tokens it handles never reach a browser bundle.
import 'server-only';

export { forwardToApi, type ForwardOptions } from './forward.ts';
export { apiClientForUser, verifiedAccessToken, verifiedApiClient } from './for-user.ts';
