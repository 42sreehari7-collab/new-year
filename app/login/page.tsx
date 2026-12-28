import { redirect } from 'next/navigation';
import { getDB } from '@/lib/db';
import { getStudentSession } from '@/lib/security';
import { LoginClient } from '@/components/LoginClient';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const existingSession = getStudentSession();
  if (existingSession) {
    redirect('/reveal');
  }

  const students = await getDB().listStudentLoginNames();
  return <LoginClient students={students} />;
}
