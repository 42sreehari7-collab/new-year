import { z } from 'zod';
import { handleApiError, jsonNoStore } from '@/lib/api-response';
import {
  buildAdminSessionCookie,
  checkRateLimit,
  clearRateLimit,
  getAdminConfiguredPassword,
  getClientIpFromHeaders,
  recordRateLimitFailure,
  verifyAdminPassword,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

const adminLoginSchema = z.object({
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  try {
    if (!getAdminConfiguredPassword()) {
      return jsonNoStore(
        {
          error:
            'Admin password is not configured. Set ADMIN_PASSWORD in .env.local (or run `npm run setup`) and restart the server.',
        },
        { status: 503 }
      );
    }

    const ip = getClientIpFromHeaders(req.headers);
    const key = `admin-ip:${ip}`;
    const limit = checkRateLimit(key, 6, 15 * 60 * 1000);
    if (!limit.allowed) {
      return jsonNoStore(
        { error: `Too many failed attempts. Try again in ${limit.retryAfterSec} seconds.` },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonNoStore({ error: 'Please enter the administrator password.' }, { status: 400 });
    }

    if (!verifyAdminPassword(parsed.data.password)) {
      recordRateLimitFailure(key, 6, 15 * 60 * 1000, 15 * 60 * 1000);
      return jsonNoStore({ error: 'Incorrect administrator password.' }, { status: 401 });
    }

    clearRateLimit(key);
    const cookie = buildAdminSessionCookie();
    const res = jsonNoStore({ authenticated: true });
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
