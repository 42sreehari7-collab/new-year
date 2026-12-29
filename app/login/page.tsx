import { redirect } from 'next/navigation';
import { getDB } from '@/lib/db';
import { getStudentSession } from '@/lib/security';
import { buildSetupDiagnostic } from '@/lib/setup-check';
import { LoginClient } from '@/components/LoginClient';
import { SetupNotice } from '@/components/SetupNotice';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  let existingSession = null;
  try {
    existingSession = getStudentSession();
  } catch (err) {
    console.error('[LoginPage Session Error]', err instanceof Error ? err.message : err);
    return <SetupNotice diagnostic={buildSetupDiagnostic(err)} />;
  }
  if (existingSession) {
    redirect('/reveal');
  }

  try {
    const students = await getDB().listStudentLoginNames();
    return <LoginClient students={students} />;
  } catch (err) {
    console.error('[LoginPage Error]', err instanceof Error ? err.message : err);
    return <SetupNotice diagnostic={buildSetupDiagnostic(err)} />;
  }
}
