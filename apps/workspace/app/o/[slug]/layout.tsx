// The workspace of one organisation, open only to its active members (D-221). The page, route handlers and server
// actions below check again: a layout does not re-run on client navigation.
import type { ReactNode } from 'react';

import { requireOrgAccess } from '../../../server/guard';

export default async function OrganisationLayout({
  children,
  params,
}: Readonly<{ children: ReactNode; params: Promise<{ slug: string }> }>): Promise<ReactNode> {
  await requireOrgAccess((await params).slug);
  return children;
}
