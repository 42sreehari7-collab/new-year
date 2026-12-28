import { getDB } from '@/lib/db';
import { getAdminSession } from '@/lib/security';
import { AdminClient } from '@/components/AdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const session = getAdminSession();
  if (!session) {
    return <AdminClient initialAuthenticated={false} initialSnapshot={null} />;
  }

  const snapshot = await getDB().getAdminSnapshot();
  return <AdminClient initialAuthenticated={true} initialSnapshot={snapshot} />;
}
