// Figma 557:23965 (393), 557:23972 (1440): the placeholder until the M0.11 shell (D-215).
import { getTranslations } from 'next-intl/server';

import { Placeholder } from '@veryheard/ui/components';

export default async function Page() {
  const t = await getTranslations('Home');
  return <Placeholder title={t('title')} line={t('line')} />;
}
