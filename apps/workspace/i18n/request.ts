// next-intl's configuration for each request (D-031), found by the plugin in `next.config.ts`. English only until
// other languages arrive (Q-009); this app loads its own catalogue and no other.
import { getRequestConfig } from 'next-intl/server';

import { DEFAULT_LOCALE } from '@veryheard/core/i18n';
import messages from '@veryheard/core/messages/en/workspace.json';

export default getRequestConfig(() => ({ locale: DEFAULT_LOCALE, messages }));
