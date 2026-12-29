import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { STUDENT_COUNT, isValidStudentId } from '../students';
import {
  computeIntegrityHash,
  generateSecureDerangement,
  validateAssignments,
  type DerangementValidationResult,
} from '../derangement';
import {
  generateStudentAccessCode,
  getSessionSecret,
  hashAccessCode,
  verifyAccessCode,
} from '../security';
import { AppError } from '../errors';
import type {
  AdminDashboardSnapshot,
  AuditLogItem,
  EventStatus,
  IssuedAccessCodeSlip,
  PublicEventSummary,
  SecretFriendDB,
  StudentLoginListItem,
  StudentOwnStatus,
} from './types';

function createAdminSupabaseClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/^["']|["']$/g, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim().replace(/^["']|["']$/g, '');
  if (!url || !serviceKey) {
    throw new AppError(
      'Supabase URL or SUPABASE_SERVICE_ROLE_KEY is missing.',
      503,
      'SUPABASE_NOT_CONFIGURED'
    );
  }

  // New Supabase secret keys (sb_secret_...) are opaque API keys, NOT JWTs.
  // Older supabase-js versions send them inside `Authorization: Bearer ...`,
  // which Supabase's gateway rejects with "Invalid JWT". Send them via `apikey` only.
  const isOpaqueSecretKey = serviceKey.startsWith('sb_secret_');

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: isOpaqueSecretKey
      ? {
          fetch: (input: RequestInfo | URL, init?: RequestInit) => {
            const headers = new Headers(input instanceof Request ? input.headers : undefined);
            if (init?.headers) {
              new Headers(init.headers).forEach((value, key) => {
                headers.set(key, value);
              });
            }
            headers.set('apikey', serviceKey);
            const auth = headers.get('authorization');
            if (auth && auth.includes(serviceKey)) {
              headers.delete('authorization');
            }
            return fetch(input, { ...init, headers });
          },
        }
      : undefined,
  });
}

/**
 * Production Supabase PostgreSQL Adapter.
 * Uses strictly server-side service role credentials and RLS-protected tables.
 * Pairings are never returned to any public or admin query.
 */
export class SupabaseSecretFriendDB implements SecretFriendDB {
  public readonly driver = 'supabase' as const;
  private client: SupabaseClient;

  constructor() {
    this.client = createAdminSupabaseClient();
  }

  private async getEventState() {
    const { data, error } = await this.client
      .from('event_state')
      .select('status, is_locked, generated_at, locked_at, integrity_hash, last_validation')
      .eq('id', 1)
      .single();

    if (error || !data) {
      const msg = error?.message || '';
      const code = error?.code || '';
      console.error('[Supabase getEventState error]', code, msg);

      if (
        code === '42P01' ||
        code === 'PGRST205' ||
        msg.toLowerCase().includes('could not find the table') ||
        msg.toLowerCase().includes('does not exist')
      ) {
        throw new AppError(
          'Supabase database schema has not been installed yet. Open Supabase SQL Editor and run supabase/schema.sql.',
          503,
          'SCHEMA_MISSING'
        );
      }

      if (
        msg.toLowerCase().includes('invalid api key') ||
        msg.toLowerCase().includes('jwt') ||
        code === '42501' ||
        msg.toLowerCase().includes('permission denied')
      ) {
        const safeDetail = `${code ? `[${code}] ` : ''}${msg || 'Unauthorized'}`.slice(0, 180);
        throw new AppError(
          `Supabase rejected the request (${safeDetail}). Verify SUPABASE_SERVICE_ROLE_KEY is your secret key (sb_secret_... or legacy service_role key) and that supabase/schema.sql grants access to service_role.`,
          503,
          'INVALID_SUPABASE_KEY'
        );
      }

      throw new AppError(
        `Failed to read event state from Supabase (${code || 'DB_ERROR'}). Check Vercel server logs and confirm supabase/schema.sql has been run.`,
        500,
        'DB_ERROR'
      );
    }
    return data as {
      status: EventStatus;
      is_locked: boolean;
      generated_at: string | null;
      locked_at: string | null;
      integrity_hash: string | null;
      last_validation: DerangementValidationResult | null;
    };
  }

  async getPublicEventSummary(): Promise<PublicEventSummary> {
    const [state, totalRes, revealedRes, assignedRes] = await Promise.all([
      this.getEventState(),
      this.client.from('students').select('id', { count: 'exact', head: true }),
      this.client
        .from('students')
        .select('id', { count: 'exact', head: true })
        .eq('has_revealed', true),
      this.client.from('assignments').select('giver_id', { count: 'exact', head: true }),
    ]);

    return {
      status: state.status,
      totalStudents: totalRes.count ?? STUDENT_COUNT,
      revealedCount: revealedRes.count ?? 0,
      isLocked: state.is_locked,
      assignmentsReady: (assignedRes.count ?? 0) === STUDENT_COUNT,
      generatedAt: state.generated_at,
      lockedAt: state.locked_at,
    };
  }

  async listStudentLoginNames(): Promise<StudentLoginListItem[]> {
    const { data, error } = await this.client
      .from('students')
      .select('id, name')
      .order('id', { ascending: true });

    if (error || !data) {
      throw new AppError('Failed to fetch student roster.', 500, 'DB_ERROR');
    }
    return data as StudentLoginListItem[];
  }

  async verifyStudentCredentials(
    studentId: number,
    rawAccessCode: string
  ): Promise<{ ok: boolean; studentName?: string; reason?: string }> {
    if (!isValidStudentId(studentId)) {
      return { ok: false, reason: 'Invalid student selection or access code.' };
    }

    const { data: student, error } = await this.client
      .from('students')
      .select('id, name, pin_hash, pin_salt')
      .eq('id', studentId)
      .single();

    if (error || !student) {
      return { ok: false, reason: 'Invalid student selection or access code.' };
    }

    if (!student.pin_hash || !student.pin_salt) {
      return {
        ok: false,
        reason:
          'Your access code has not been issued yet. Please ask your class administrator.',
      };
    }

    const valid = verifyAccessCode(rawAccessCode, student.pin_hash, student.pin_salt);
    if (!valid) {
      return { ok: false, reason: 'Invalid student name or access code.' };
    }

    await this.client
      .from('students')
      .update({ has_logged_in: true, last_login_at: new Date().toISOString() })
      .eq('id', studentId);

    await this.client.from('audit_logs').insert({
      actor: 'student',
      action: 'STUDENT_LOGIN',
      detail: `Roll #${String(studentId).padStart(2, '0')} signed in.`,
    });

    return { ok: true, studentName: student.name };
  }

  async getOwnStudentStatus(authenticatedStudentId: number): Promise<StudentOwnStatus> {
    if (!isValidStudentId(authenticatedStudentId)) {
      throw new AppError('Unauthorized student session.', 401, 'UNAUTHORIZED');
    }

    const [state, studentRes] = await Promise.all([
      this.getEventState(),
      this.client
        .from('students')
        .select('id, name, has_revealed, revealed_at')
        .eq('id', authenticatedStudentId)
        .single(),
    ]);

    if (studentRes.error || !studentRes.data) {
      throw new AppError('Student record not found.', 404, 'NOT_FOUND');
    }

    let secretFriendName: string | null = null;
    if (studentRes.data.has_revealed && state.is_locked) {
      const { data: rpcData, error: rpcErr } = await this.client.rpc(
        'reveal_assignment_for_student',
        { p_student_id: authenticatedStudentId }
      );
      if (!rpcErr && Array.isArray(rpcData) && rpcData[0]) {
        secretFriendName = rpcData[0].receiver_name;
      }
    }

    return {
      studentId: studentRes.data.id,
      studentName: studentRes.data.name,
      eventStatus: state.status,
      hasRevealed: Boolean(studentRes.data.has_revealed),
      revealedAt: studentRes.data.revealed_at,
      secretFriendName,
    };
  }

  async revealOwnAssignment(authenticatedStudentId: number): Promise<{
    studentId: number;
    studentName: string;
    secretFriendName: string;
    revealedAt: string;
    wasAlreadyRevealed: boolean;
  }> {
    if (!isValidStudentId(authenticatedStudentId)) {
      throw new AppError('Unauthorized student session.', 401, 'UNAUTHORIZED');
    }

    const { data, error } = await this.client.rpc('reveal_assignment_for_student', {
      p_student_id: authenticatedStudentId,
    });

    if (error) {
      if (error.message.includes('EVENT_NOT_LOCKED')) {
        throw new AppError(
          'The Secret Friend event has not been launched yet.',
          403,
          'EVENT_NOT_LOCKED'
        );
      }
      throw new AppError('Unable to reveal assignment at this moment.', 500, 'DB_ERROR');
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw new AppError('Assignment record missing.', 500, 'MISSING_ASSIGNMENT');
    }

    return {
      studentId: row.giver_id,
      studentName: row.giver_name,
      secretFriendName: row.receiver_name,
      revealedAt: row.revealed_at,
      wasAlreadyRevealed: Boolean(row.was_already_revealed),
    };
  }

  async getAdminSnapshot(): Promise<AdminDashboardSnapshot> {
    const [state, studentsRes, logsRes] = await Promise.all([
      this.getEventState(),
      this.client
        .from('students')
        .select(
          'id, name, pin_hash, access_code_issued_at, has_logged_in, last_login_at, has_revealed, revealed_at'
        )
        .order('id', { ascending: true }),
      this.client
        .from('audit_logs')
        .select('id, created_at, actor, action, detail')
        .order('created_at', { ascending: false })
        .limit(40),
    ]);

    if (studentsRes.error || !studentsRes.data) {
      throw new AppError('Failed to fetch admin dashboard data.', 500, 'DB_ERROR');
    }

    const rows = studentsRes.data.map((s) => ({
      id: s.id as number,
      name: s.name as string,
      hasAccessCode: Boolean(s.pin_hash),
      accessCodeIssuedAt: (s.access_code_issued_at as string | null) ?? null,
      hasLoggedIn: Boolean(s.has_logged_in),
      lastLoginAt: (s.last_login_at as string | null) ?? null,
      hasRevealed: Boolean(s.has_revealed),
      revealedAt: (s.revealed_at as string | null) ?? null,
    }));

    const auditLogs: AuditLogItem[] = (logsRes.data ?? []).map((l) => ({
      id: String(l.id),
      timestamp: String(l.created_at),
      actor: l.actor as AuditLogItem['actor'],
      action: String(l.action),
      detail: String(l.detail),
    }));

    return {
      driver: this.driver,
      status: state.status,
      isLocked: state.is_locked,
      totalStudents: rows.length,
      codesIssuedCount: rows.filter((r) => r.hasAccessCode).length,
      loggedInCount: rows.filter((r) => r.hasLoggedIn).length,
      revealedCount: rows.filter((r) => r.hasRevealed).length,
      integrityHashPreview: state.integrity_hash
        ? `${state.integrity_hash.slice(0, 12)}…${state.integrity_hash.slice(-8)}`
        : null,
      generatedAt: state.generated_at,
      lockedAt: state.locked_at,
      lastValidation: state.last_validation,
      students: rows,
      auditLogs,
    };
  }

  async issueAccessCodes(options: {
    mode: 'missing' | 'all' | 'single';
    studentId?: number;
  }): Promise<IssuedAccessCodeSlip[]> {
    const { data: students, error } = await this.client
      .from('students')
      .select('id, name, pin_hash')
      .order('id', { ascending: true });

    if (error || !students) {
      throw new AppError('Failed to load students.', 500, 'DB_ERROR');
    }

    let targets = students;
    if (options.mode === 'single') {
      if (!options.studentId || !isValidStudentId(options.studentId)) {
        throw new AppError('Valid student ID required.', 400, 'INVALID_STUDENT_ID');
      }
      targets = students.filter((s) => s.id === options.studentId);
    } else if (options.mode === 'missing') {
      targets = students.filter((s) => !s.pin_hash);
    }

    const now = new Date().toISOString();
    const seen = new Set<string>();
    const slips: IssuedAccessCodeSlip[] = [];

    for (const s of targets) {
      let code = generateStudentAccessCode();
      while (seen.has(code)) code = generateStudentAccessCode();
      seen.add(code);

      const { hash, salt } = hashAccessCode(code);
      const { error: updErr } = await this.client
        .from('students')
        .update({ pin_hash: hash, pin_salt: salt, access_code_issued_at: now })
        .eq('id', s.id);

      if (updErr) {
        throw new AppError('Failed to save access code hash.', 500, 'DB_ERROR');
      }
      slips.push({ studentId: s.id, studentName: s.name, accessCode: code });
    }

    if (slips.length > 0) {
      await this.client.from('audit_logs').insert({
        actor: 'admin',
        action: 'ACCESS_CODES_ISSUED',
        detail:
          options.mode === 'single'
            ? `Rotated access code for Roll #${String(options.studentId).padStart(2, '0')}.`
            : `Issued ${slips.length} student access code(s) (${options.mode}).`,
      });
    }

    return slips;
  }

  async generateAssignments(): Promise<{
    validation: DerangementValidationResult;
    integrityHashPreview: string;
    generatedAt: string;
  }> {
    const state = await this.getEventState();
    if (state.is_locked || state.status === 'LOCKED') {
      throw new AppError(
        'Assignments are permanently locked and cannot be regenerated.',
        409,
        'EVENT_LOCKED'
      );
    }
    if (state.status === 'GENERATED') {
      throw new AppError(
        'Assignments are already generated. Use pre-launch reset if needed before locking.',
        409,
        'ALREADY_GENERATED'
      );
    }

    const studentIds = (await this.listStudentLoginNames()).map((s) => s.id);
    const pairs = generateSecureDerangement(studentIds);
    const validation = validateAssignments(studentIds, pairs);
    if (!validation.valid) {
      throw new AppError(`Validation failed: ${validation.error}`, 500, 'VALIDATION_FAILED');
    }

    const integrityHash = computeIntegrityHash(pairs, getSessionSecret());
    const payload = pairs.map((p) => ({ giver_id: p.giverId, receiver_id: p.receiverId }));

    const { error } = await this.client.rpc('generate_derangement_assignments', {
      p_assignments: payload,
      p_integrity_hash: integrityHash,
      p_validation: validation,
    });

    if (error) {
      if (error.message.includes('ALREADY_GENERATED') || error.message.includes('EVENT_LOCKED')) {
        throw new AppError('Assignments already exist or event is locked.', 409, 'EVENT_LOCKED');
      }
      throw new AppError('Failed to save assignments in Supabase.', 500, 'DB_ERROR');
    }

    return {
      validation,
      integrityHashPreview: `${integrityHash.slice(0, 12)}…${integrityHash.slice(-8)}`,
      generatedAt: new Date().toISOString(),
    };
  }

  async lockEvent(): Promise<{ lockedAt: string }> {
    const { data, error } = await this.client.rpc('lock_event');
    if (error) {
      if (error.message.includes('ALREADY_LOCKED')) {
        throw new AppError('Event is already permanently locked.', 409, 'ALREADY_LOCKED');
      }
      if (error.message.includes('NOT_GENERATED')) {
        throw new AppError('Generate all 31 assignments before locking.', 409, 'NOT_GENERATED');
      }
      throw new AppError('Failed to lock event.', 500, 'DB_ERROR');
    }
    return { lockedAt: typeof data === 'string' ? data : new Date().toISOString() };
  }

  async resetEventPreLaunch(): Promise<void> {
    const { error } = await this.client.rpc('reset_event_pre_launch');
    if (error) {
      if (error.message.includes('LOCKED_NO_RESET') || error.message.includes('ALREADY_REVEALED')) {
        throw new AppError(
          'Reset is permanently disabled once locked or after any student reveal.',
          403,
          'LOCKED_NO_RESET'
        );
      }
      throw new AppError('Failed to reset event.', 500, 'DB_ERROR');
    }
  }
}
