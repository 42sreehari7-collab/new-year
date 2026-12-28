import { getDB } from '@/lib/db';
import { handleApiError, jsonNoStore } from '@/lib/api-response';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const students = await getDB().listStudentLoginNames();
    return jsonNoStore({ students });
  } catch (err) {
    return handleApiError(err);
  }
}
