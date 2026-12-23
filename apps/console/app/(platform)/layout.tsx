// Every console page but `/sign-in` needs a platform role (D-221). Pages, route handlers and server actions in this
// group check again: a layout does not re-run on client navigation.
import type { ReactNode } from 'react';

import { requirePlatformAccess } from '../../server/guard';

export default async function PlatformLayout({ children }: Readonly<{ children: ReactNode }>): Promise<ReactNode> {
  await requirePlatformAccess();
  return children;
}
