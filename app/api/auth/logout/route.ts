import { z } from 'zod';
import { jsonNoStore } from '@/lib/api-response';
import { ADMIN_COOKIE_NAME, STUDENT_COOKIE_NAME } from '@/lib/security';

export const dynamic = 'force-dynamic';

const logoutSchema = z.object({
  scope: z.enum(['student', 'admin', 'all']).optional().default('student'),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const parsed = logoutSchema.safeParse(body);
  const scope = parsed.success ? parsed.data.scope : 'student';

  const res = jsonNoStore({ ok: true });
  if (scope === 'student' || scope === 'all') {
    res.cookies.set(STUDENT_COOKIE_NAME, '', {
      httpOnly: true,
      path: '/',
      maxAge: 0,
    });
  }
  if (scope === 'admin' || scope === 'all') {
    res.cookies.set(ADMIN_COOKIE_NAME, '', {
      httpOnly: true,
      path: '/',
      maxAge: 0,
    });
  }
  return res;
}
