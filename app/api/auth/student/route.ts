import { z } from 'zod';
import { getDB } from '@/lib/db';
import { handleApiError, jsonNoStore } from '@/lib/api-response';
import {
  buildStudentSessionCookie,
  checkRateLimit,
  clearRateLimit,
  getClientIpFromHeaders,
  recordRateLimitFailure,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

const loginSchema = z.object({
  studentId: z.number().int().min(1).max(31),
  accessCode: z.string().min(4).max(40),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIpFromHeaders(req.headers);
    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonNoStore(
        { error: 'Please select your name and enter your private access code.' },
        { status: 400 }
      );
    }

    const { studentId, accessCode } = parsed.data;
    const ipKey = `student-ip:${ip}`;
    const studentKey = `student-id:${ip}:${studentId}`;

    const ipCheck = checkRateLimit(ipKey, 25, 10 * 60 * 1000);
    if (!ipCheck.allowed) {
      return jsonNoStore(
        {
          error: `Too many sign-in attempts. Please wait ${ipCheck.retryAfterSec} seconds before trying again.`,
        },
        { status: 429 }
      );
    }

    const studentCheck = checkRateLimit(studentKey, 8, 10 * 60 * 1000);
    if (!studentCheck.allowed) {
      return jsonNoStore(
        {
          error: `Too many incorrect codes for this student. Please wait ${studentCheck.retryAfterSec} seconds.`,
        },
        { status: 429 }
      );
    }

    const result = await getDB().verifyStudentCredentials(studentId, accessCode);
    if (!result.ok) {
      recordRateLimitFailure(ipKey, 25, 10 * 60 * 1000, 5 * 60 * 1000);
      recordRateLimitFailure(studentKey, 8, 10 * 60 * 1000, 5 * 60 * 1000);
      return jsonNoStore(
        { error: result.reason || 'Invalid student name or access code.' },
        { status: 401 }
      );
    }

    clearRateLimit(studentKey);

    const cookie = buildStudentSessionCookie(studentId);
    const res = jsonNoStore({
      authenticated: true,
      studentId,
      studentName: result.studentName,
    });
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
