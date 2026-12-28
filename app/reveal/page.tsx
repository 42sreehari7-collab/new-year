import { redirect } from 'next/navigation';
import { getDB } from '@/lib/db';
import { getStudentSession } from '@/lib/security';
import { RevealClient } from '@/components/RevealClient';

export const dynamic = 'force-dynamic';

export default async function RevealPage() {
  const session = getStudentSession();
  if (!session) {
    redirect('/login');
  }

  const initialStatus = await getDB().getOwnStudentStatus(session.studentId);
  return <RevealClient initialStatus={initialStatus} />;
}
