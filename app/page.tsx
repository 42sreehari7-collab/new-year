import { getDB } from '@/lib/db';
import { buildSetupDiagnostic } from '@/lib/setup-check';
import { HomeClient } from '@/components/HomeClient';
import { SetupNotice } from '@/components/SetupNotice';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  try {
    const initialSummary = await getDB().getPublicEventSummary();
    return <HomeClient initialSummary={initialSummary} />;
  } catch (err) {
    console.error('[HomePage Error]', err instanceof Error ? err.message : err);
    return <SetupNotice diagnostic={buildSetupDiagnostic(err)} />;
  }
}
