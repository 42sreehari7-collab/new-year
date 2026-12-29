import { getDB } from '@/lib/db';
import { getAdminSession } from '@/lib/security';
import { buildSetupDiagnostic } from '@/lib/setup-check';
import { AdminClient } from '@/components/AdminClient';
import { SetupNotice } from '@/components/SetupNotice';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  let session = null;
  try {
    session = getAdminSession();
  } catch (err) {
    console.error('[AdminPage Session Error]', err instanceof Error ? err.message : err);
    return <SetupNotice diagnostic={buildSetupDiagnostic(err)} />;
  }
  if (!session) {
    return <AdminClient initialAuthenticated={false} initialSnapshot={null} />;
  }

  try {
    const snapshot = await getDB().getAdminSnapshot();
    return <AdminClient initialAuthenticated={true} initialSnapshot={snapshot} />;
  } catch (err) {
    console.error('[AdminPage Error]', err instanceof Error ? err.message : err);
    return <SetupNotice diagnostic={buildSetupDiagnostic(err)} />;
  }
}
