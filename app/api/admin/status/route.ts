import { getDB } from '@/lib/db';
import { handleApiError, jsonNoStore } from '@/lib/api-response';
import { getAdminSession } from '@/lib/security';

export const dynamic = 'force-dynamic';

/**
 * Returns participation status and aggregate metrics only.
 * NEVER returns secret pairings.
 */
export async function GET() {
  try {
    const session = getAdminSession();
    if (!session) {
      return jsonNoStore({ error: 'Admin authentication required.' }, { status: 401 });
    }

    const snapshot = await getDB().getAdminSnapshot();
    return jsonNoStore(snapshot);
  } catch (err) {
    return handleApiError(err);
  }
}
