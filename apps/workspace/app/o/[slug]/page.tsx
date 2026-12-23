// No workspace page exists until the M0.11 shell, so a member gets Next's 404 too; the guard still runs first, so a
// visitor without a session is sent to sign in and nobody learns which organisations exist (D-221).
import { notFound } from 'next/navigation';

import { requireOrgAccess } from '../../../server/guard';

export default async function OrganisationPage({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>): Promise<never> {
  await requireOrgAccess((await params).slug);
  notFound();
}
