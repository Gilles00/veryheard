// The same-origin `/v1` route (D-221): browser code calls the API through here, and the API sees the verified user's
// token, never a page script. No route guard (D-224): the API decides access.
import { forwardToApi } from '@veryheard/core/api/server';

import { env } from '../../../env';
import { sessionClient } from '../../../server/supabase';

const forward = (request: Request): Promise<Response> =>
  forwardToApi(request, { apiBaseUrl: env.parse().server.API_BASE_URL, session: sessionClient });

export const GET = (request: Request): Promise<Response> => forward(request);
export const POST = (request: Request): Promise<Response> => forward(request);
export const PUT = (request: Request): Promise<Response> => forward(request);
export const PATCH = (request: Request): Promise<Response> => forward(request);
export const DELETE = (request: Request): Promise<Response> => forward(request);
