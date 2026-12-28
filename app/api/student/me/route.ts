import { getDB } from '@/lib/db';
import { handleApiError, jsonNoStore } from '@/lib/api-response';
import { getStudentSession } from '@/lib/security';

export const dynamic = 'force-dynamic';

/**
 * Returns ONLY the authenticated student's own status and (if already revealed)
 * their own secret friend. Any query params or IDs passed by the client are
 * completely ignored to prevent IDOR.
 */
export async function GET() {
  try {
    const session = getStudentSession();
    if (!session) {
      return jsonNoStore({ error: 'Authentication required.' }, { status: 401 });
    }

    const status = await getDB().getOwnStudentStatus(session.studentId);
    return jsonNoStore(status);
  } catch (err) {
    return handleApiError(err);
  }
}
