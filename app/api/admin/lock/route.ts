import { z } from 'zod';
import { getDB } from '@/lib/db';
import { handleApiError, jsonNoStore } from '@/lib/api-response';
import { getAdminSession } from '@/lib/security';

export const dynamic = 'force-dynamic';

const lockSchema = z.object({
  confirmation: z.literal('LOCK 2027'),
});

export async function POST(req: Request) {
  try {
    const session = getAdminSession();
    if (!session) {
      return jsonNoStore({ error: 'Admin authentication required.' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = lockSchema.safeParse(body);
    if (!parsed.success) {
      return jsonNoStore(
        { error: 'Please type "LOCK 2027" exactly to permanently lock and launch the event.' },
        { status: 400 }
      );
    }

    const result = await getDB().lockEvent();
    return jsonNoStore(result);
  } catch (err) {
    return handleApiError(err);
  }
}
