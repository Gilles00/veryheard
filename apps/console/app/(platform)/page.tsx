// Figma 557:43528 (1440): the placeholder until the M0.11 shell (D-215), for platform staff only (D-221).
import { getTranslations } from 'next-intl/server';

import { Placeholder } from '@veryheard/ui/components';

import { requirePlatformAccess } from '../../server/guard';

export default async function Page() {
  await requirePlatformAccess();
  const t = await getTranslations('Home');
  return <Placeholder title={t('title')} line={t('line')} />;
}
