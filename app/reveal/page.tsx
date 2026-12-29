import { redirect } from 'next/navigation';
import { getDB } from '@/lib/db';
import { getStudentSession } from '@/lib/security';
import { buildSetupDiagnostic } from '@/lib/setup-check';
import { RevealClient } from '@/components/RevealClient';
import { SetupNotice } from '@/components/SetupNotice';

export const dynamic = 'force-dynamic';

export default async function RevealPage() {
  let session = null;
  try {
    session = getStudentSession();
  } catch (err) {
    console.error('[RevealPage Session Error]', err instanceof Error ? err.message : err);
    return <SetupNotice diagnostic={buildSetupDiagnostic(err)} />;
  }
  if (!session) {
    redirect('/login');
  }

  try {
    const initialStatus = await getDB().getOwnStudentStatus(session.studentId);
    return <RevealClient initialStatus={initialStatus} />;
  } catch (err) {
    console.error('[RevealPage Error]', err instanceof Error ? err.message : err);
    return <SetupNotice diagnostic={buildSetupDiagnostic(err)} />;
  }
}
