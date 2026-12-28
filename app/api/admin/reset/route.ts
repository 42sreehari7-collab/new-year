import { z } from 'zod';
import { getDB } from '@/lib/db';
import { handleApiError, jsonNoStore } from '@/lib/api-response';
import { getAdminSession, verifyAdminPassword } from '@/lib/security';

export const dynamic = 'force-dynamic';

const resetSchema = z.object({
  confirmation: z.literal('RESET 2027'),
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  try {
    const session = getAdminSession();
    if (!session) {
      return jsonNoStore({ error: 'Admin authentication required.' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return jsonNoStore(
        { error: 'Enter your admin password and type "RESET 2027" to reset before launch.' },
        { status: 400 }
      );
    }

    if (!verifyAdminPassword(parsed.data.password)) {
      return jsonNoStore({ error: 'Admin password verification failed.' }, { status: 401 });
    }

    await getDB().resetEventPreLaunch();
    return jsonNoStore({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
