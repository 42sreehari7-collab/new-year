import { z } from 'zod';
import { getDB } from '@/lib/db';
import { handleApiError, jsonNoStore } from '@/lib/api-response';
import { getAdminSession } from '@/lib/security';

export const dynamic = 'force-dynamic';

const issueCodesSchema = z.object({
  mode: z.enum(['missing', 'all', 'single']),
  studentId: z.number().int().min(1).max(31).optional(),
});

export async function POST(req: Request) {
  try {
    const session = getAdminSession();
    if (!session) {
      return jsonNoStore({ error: 'Admin authentication required.' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = issueCodesSchema.safeParse(body);
    if (!parsed.success) {
      return jsonNoStore({ error: 'Invalid access code request.' }, { status: 400 });
    }

    if (parsed.data.mode === 'single' && !parsed.data.studentId) {
      return jsonNoStore(
        { error: 'Please provide a valid student ID when rotating a single code.' },
        { status: 400 }
      );
    }

    const slips = await getDB().issueAccessCodes(parsed.data);
    return jsonNoStore({ issued: slips, count: slips.length });
  } catch (err) {
    return handleApiError(err);
  }
}
