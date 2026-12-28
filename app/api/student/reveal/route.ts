import { getDB } from '@/lib/db';
import { handleApiError, jsonNoStore } from '@/lib/api-response';
import { getStudentSession } from '@/lib/security';

export const dynamic = 'force-dynamic';

/**
 * Idempotently reveals the authenticated student's own pre-generated secret friend.
 * Request body is ignored; identity comes strictly from the verified HttpOnly cookie.
 */
export async function POST() {
  try {
    const session = getStudentSession();
    if (!session) {
      return jsonNoStore({ error: 'Authentication required.' }, { status: 401 });
    }

    const reveal = await getDB().revealOwnAssignment(session.studentId);
    return jsonNoStore(reveal);
  } catch (err) {
    return handleApiError(err);
  }
}
