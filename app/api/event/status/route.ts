import { getDB } from '@/lib/db';
import { handleApiError, jsonNoStore } from '@/lib/api-response';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const summary = await getDB().getPublicEventSummary();
    return jsonNoStore(summary);
  } catch (err) {
    return handleApiError(err);
  }
}
