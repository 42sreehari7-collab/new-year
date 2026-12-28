import { getDB } from '@/lib/db';
import { handleApiError, jsonNoStore } from '@/lib/api-response';
import { getAdminSession } from '@/lib/security';

export const dynamic = 'force-dynamic';

/**
 * Generates and mathematically validates all 31 derangement assignments once.
 * Returns ONLY validation summary & tamper-seal hash preview (NO pairings).
 */
export async function POST() {
  try {
    const session = getAdminSession();
    if (!session) {
      return jsonNoStore({ error: 'Admin authentication required.' }, { status: 401 });
    }

    const result = await getDB().generateAssignments();
    return jsonNoStore(result);
  } catch (err) {
    return handleApiError(err);
  }
}
