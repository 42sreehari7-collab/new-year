import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { STUDENT_COUNT, STUDENT_ROSTER, isValidStudentId } from '../students';
import {
  computeIntegrityHash,
  generateSecureDerangement,
  validateAssignments,
  type AssignmentPair,
  type DerangementValidationResult,
} from '../derangement';
import {
  decryptString,
  encryptString,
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

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'secret-friend.enc.json');

interface StoredStudentRecord {
  id: number;
  name: string;
  pinHash: string | null;
  pinSalt: string | null;
  accessCodeIssuedAt: string | null;
  hasLoggedIn: boolean;
  lastLoginAt: string | null;
  hasRevealed: boolean;
  revealedAt: string | null;
}

interface StoredDatabaseSchema {
  version: 1;
  status: EventStatus;
  isLocked: boolean;
  generatedAt: string | null;
  lockedAt: string | null;
  integrityHash: string | null;
  lastValidation: DerangementValidationResult | null;
  students: StoredStudentRecord[];
  assignments: AssignmentPair[];
  auditLogs: AuditLogItem[];
}

// Single-process exclusive async mutex to guarantee strict serialization
let mutexChain: Promise<void> = Promise.resolve();

async function withMutex<T>(fn: () => Promise<T>): Promise<T> {
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const previous = mutexChain;
  mutexChain = previous.then(() => next);
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

function createInitialDb(): StoredDatabaseSchema {
  return {
    version: 1,
    status: 'SETUP',
    isLocked: false,
    generatedAt: null,
    lockedAt: null,
    integrityHash: null,
    lastValidation: null,
    students: STUDENT_ROSTER.map((s) => ({
      id: s.id,
      name: s.name,
      pinHash: null,
      pinSalt: null,
      accessCodeIssuedAt: null,
      hasLoggedIn: false,
      lastLoginAt: null,
      hasRevealed: false,
      revealedAt: null,
    })),
    assignments: [],
    auditLogs: [
      {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        actor: 'system',
        action: 'DATABASE_INITIALIZED',
        detail: `Registered ${STUDENT_COUNT} students in encrypted local store.`,
      },
    ],
  };
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function readDbFromDisk(): StoredDatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDb();
    writeDbToDisk(initial);
    return initial;
  }

  const rawEnvelope = fs.readFileSync(DB_FILE, 'utf8');
  const decrypted = decryptString(rawEnvelope);
  const parsed = JSON.parse(decrypted) as StoredDatabaseSchema;

  // Ensure roster integrity matches exact 31 students
  if (!Array.isArray(parsed.students) || parsed.students.length !== STUDENT_COUNT) {
    throw new Error('Stored database student roster integrity check failed.');
  }
  return parsed;
}

function writeDbToDisk(db: StoredDatabaseSchema): void {
  ensureDataDir();
  const encrypted = encryptString(JSON.stringify(db));
  const tmpPath = `${DB_FILE}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  const fd = fs.openSync(tmpPath, 'w', 0o600);
  try {
    fs.writeFileSync(fd, encrypted, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmpPath, DB_FILE);
}

function pushAudit(
  db: StoredDatabaseSchema,
  actor: AuditLogItem['actor'],
  action: string,
  detail: string
): void {
  db.auditLogs.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    actor,
    action,
    detail,
  });
  if (db.auditLogs.length > 120) {
    db.auditLogs.length = 120;
  }
}

function assertAssignmentsIntegrity(db: StoredDatabaseSchema): void {
  if (db.assignments.length === 0) return;
  const studentIds = db.students.map((s) => s.id);
  const validation = validateAssignments(studentIds, db.assignments);
  if (!validation.valid) {
    throw new AppError(
      'Database assignment integrity check failed. Please contact the administrator.',
      500,
      'INTEGRITY_ERROR'
    );
  }
  if (db.integrityHash) {
    const computed = computeIntegrityHash(db.assignments, getSessionSecret());
    const a = Buffer.from(computed, 'hex');
    const b = Buffer.from(db.integrityHash, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new AppError(
        'Assignment tamper seal mismatch detected. Access blocked for safety.',
        500,
        'TAMPER_DETECTED'
      );
    }
  }
}

export class LocalEncryptedDB implements SecretFriendDB {
  public readonly driver = 'local' as const;

  async getPublicEventSummary(): Promise<PublicEventSummary> {
    return withMutex(async () => {
      const db = readDbFromDisk();
      return {
        status: db.status,
        totalStudents: db.students.length,
        revealedCount: db.students.filter((s) => s.hasRevealed).length,
        isLocked: db.isLocked,
        assignmentsReady: db.assignments.length === STUDENT_COUNT,
        generatedAt: db.generatedAt,
        lockedAt: db.lockedAt,
      };
    });
  }

  async listStudentLoginNames(): Promise<StudentLoginListItem[]> {
    return withMutex(async () => {
      const db = readDbFromDisk();
      return db.students.map((s) => ({ id: s.id, name: s.name }));
    });
  }

  async verifyStudentCredentials(
    studentId: number,
    rawAccessCode: string
  ): Promise<{ ok: boolean; studentName?: string; reason?: string }> {
    return withMutex(async () => {
      if (!isValidStudentId(studentId)) {
        return { ok: false, reason: 'Invalid student selection or access code.' };
      }
      const db = readDbFromDisk();
      const student = db.students.find((s) => s.id === studentId);
      if (!student) {
        return { ok: false, reason: 'Invalid student selection or access code.' };
      }
      if (!student.pinHash || !student.pinSalt) {
        return {
          ok: false,
          reason:
            'Your access code has not been issued yet. Please ask your class administrator.',
        };
      }

      const valid = verifyAccessCode(rawAccessCode, student.pinHash, student.pinSalt);
      if (!valid) {
        return { ok: false, reason: 'Invalid student name or access code.' };
      }

      student.hasLoggedIn = true;
      student.lastLoginAt = new Date().toISOString();
      pushAudit(db, 'student', 'STUDENT_LOGIN', `Roll #${String(student.id).padStart(2, '0')} signed in.`);
      writeDbToDisk(db);

      return { ok: true, studentName: student.name };
    });
  }

  async getOwnStudentStatus(authenticatedStudentId: number): Promise<StudentOwnStatus> {
    return withMutex(async () => {
      if (!isValidStudentId(authenticatedStudentId)) {
        throw new AppError('Unauthorized student session.', 401, 'UNAUTHORIZED');
      }
      const db = readDbFromDisk();
      const student = db.students.find((s) => s.id === authenticatedStudentId);
      if (!student) {
        throw new AppError('Student record not found.', 404, 'NOT_FOUND');
      }

      let secretFriendName: string | null = null;
      if (student.hasRevealed && db.isLocked) {
        assertAssignmentsIntegrity(db);
        const pair = db.assignments.find((p) => p.giverId === authenticatedStudentId);
        if (pair) {
          const receiver = db.students.find((s) => s.id === pair.receiverId);
          secretFriendName = receiver?.name ?? null;
        }
      }

      return {
        studentId: student.id,
        studentName: student.name,
        eventStatus: db.status,
        hasRevealed: student.hasRevealed,
        revealedAt: student.revealedAt,
        secretFriendName,
      };
    });
  }

  async revealOwnAssignment(authenticatedStudentId: number): Promise<{
    studentId: number;
    studentName: string;
    secretFriendName: string;
    revealedAt: string;
    wasAlreadyRevealed: boolean;
  }> {
    return withMutex(async () => {
      if (!isValidStudentId(authenticatedStudentId)) {
        throw new AppError('Unauthorized student session.', 401, 'UNAUTHORIZED');
      }

      const db = readDbFromDisk();
      if (!db.isLocked || db.status !== 'LOCKED') {
        throw new AppError(
          'The Secret Friend event has not been launched yet. Please wait for your class admin to lock and open the event.',
          403,
          'EVENT_NOT_LOCKED'
        );
      }

      assertAssignmentsIntegrity(db);

      const student = db.students.find((s) => s.id === authenticatedStudentId);
      if (!student) {
        throw new AppError('Student record not found.', 404, 'NOT_FOUND');
      }

      const pair = db.assignments.find((p) => p.giverId === authenticatedStudentId);
      if (!pair) {
        throw new AppError('Assignment not found for your account.', 500, 'MISSING_ASSIGNMENT');
      }

      if (pair.giverId === pair.receiverId) {
        throw new AppError('Self-assignment guard triggered.', 500, 'SELF_MATCH_BLOCKED');
      }

      const receiver = db.students.find((s) => s.id === pair.receiverId);
      if (!receiver) {
        throw new AppError('Assigned friend record not found.', 500, 'MISSING_RECEIVER');
      }

      const wasAlreadyRevealed = student.hasRevealed && Boolean(student.revealedAt);
      if (!wasAlreadyRevealed) {
        student.hasRevealed = true;
        student.revealedAt = new Date().toISOString();
        pushAudit(
          db,
          'student',
          'ASSIGNMENT_REVEALED',
          `Roll #${String(student.id).padStart(2, '0')} revealed their secret friend.`
        );
        writeDbToDisk(db);
      }

      return {
        studentId: student.id,
        studentName: student.name,
        secretFriendName: receiver.name,
        revealedAt: student.revealedAt!,
        wasAlreadyRevealed,
      };
    });
  }

  async getAdminSnapshot(): Promise<AdminDashboardSnapshot> {
    return withMutex(async () => {
      const db = readDbFromDisk();
      return {
        driver: this.driver,
        status: db.status,
        isLocked: db.isLocked,
        totalStudents: db.students.length,
        codesIssuedCount: db.students.filter((s) => Boolean(s.pinHash)).length,
        loggedInCount: db.students.filter((s) => s.hasLoggedIn).length,
        revealedCount: db.students.filter((s) => s.hasRevealed).length,
        integrityHashPreview: db.integrityHash
          ? `${db.integrityHash.slice(0, 12)}…${db.integrityHash.slice(-8)}`
          : null,
        generatedAt: db.generatedAt,
        lockedAt: db.lockedAt,
        lastValidation: db.lastValidation,
        // STRICT PRIVACY: NO pairing or receiver data is ever included here.
        students: db.students.map((s) => ({
          id: s.id,
          name: s.name,
          hasAccessCode: Boolean(s.pinHash),
          accessCodeIssuedAt: s.accessCodeIssuedAt,
          hasLoggedIn: s.hasLoggedIn,
          lastLoginAt: s.lastLoginAt,
          hasRevealed: s.hasRevealed,
          revealedAt: s.revealedAt,
        })),
        auditLogs: db.auditLogs.slice(0, 40),
      };
    });
  }

  async issueAccessCodes(options: {
    mode: 'missing' | 'all' | 'single';
    studentId?: number;
  }): Promise<IssuedAccessCodeSlip[]> {
    return withMutex(async () => {
      const db = readDbFromDisk();
      const now = new Date().toISOString();
      const issued: IssuedAccessCodeSlip[] = [];
      const seenCodes = new Set<string>();

      let targets: StoredStudentRecord[] = [];
      if (options.mode === 'single') {
        if (!options.studentId || !isValidStudentId(options.studentId)) {
          throw new AppError('Valid student ID required.', 400, 'INVALID_STUDENT_ID');
        }
        const target = db.students.find((s) => s.id === options.studentId);
        if (!target) throw new AppError('Student not found.', 404, 'NOT_FOUND');
        targets = [target];
      } else if (options.mode === 'missing') {
        targets = db.students.filter((s) => !s.pinHash);
      } else {
        targets = db.students;
      }

      if (targets.length === 0) {
        return [];
      }

      for (const student of targets) {
        let code = generateStudentAccessCode();
        while (seenCodes.has(code)) {
          code = generateStudentAccessCode();
        }
        seenCodes.add(code);

        const { hash, salt } = hashAccessCode(code);
        student.pinHash = hash;
        student.pinSalt = salt;
        student.accessCodeIssuedAt = now;

        issued.push({
          studentId: student.id,
          studentName: student.name,
          accessCode: code,
        });
      }

      const label =
        options.mode === 'single'
          ? `Rotated access code for Roll #${String(options.studentId).padStart(2, '0')}.`
          : `Issued ${issued.length} new student access code(s) (${options.mode}).`;
      pushAudit(db, 'admin', 'ACCESS_CODES_ISSUED', label);
      writeDbToDisk(db);
      return issued;
    });
  }

  async generateAssignments(): Promise<{
    validation: DerangementValidationResult;
    integrityHashPreview: string;
    generatedAt: string;
  }> {
    return withMutex(async () => {
      const db = readDbFromDisk();

      if (db.isLocked || db.status === 'LOCKED') {
        throw new AppError(
          'Assignments are permanently locked and cannot be regenerated.',
          409,
          'EVENT_LOCKED'
        );
      }
      if (db.assignments.length > 0 || db.status === 'GENERATED') {
        throw new AppError(
          'Assignments have already been generated. To regenerate before launch, use the explicit pre-launch reset.',
          409,
          'ALREADY_GENERATED'
        );
      }

      const studentIds = db.students.map((s) => s.id);
      const pairs = generateSecureDerangement(studentIds);
      const validation = validateAssignments(studentIds, pairs);
      if (!validation.valid) {
        throw new AppError(`Validation failed: ${validation.error}`, 500, 'VALIDATION_FAILED');
      }

      const now = new Date().toISOString();
      const integrityHash = computeIntegrityHash(pairs, getSessionSecret());

      db.assignments = pairs;
      db.status = 'GENERATED';
      db.generatedAt = now;
      db.integrityHash = integrityHash;
      db.lastValidation = validation;

      pushAudit(
        db,
        'admin',
        'ASSIGNMENTS_GENERATED',
        `Generated and validated ${pairs.length} unique derangement assignments (0 self-matches, 0 duplicates).`
      );
      writeDbToDisk(db);

      return {
        validation,
        integrityHashPreview: `${integrityHash.slice(0, 12)}…${integrityHash.slice(-8)}`,
        generatedAt: now,
      };
    });
  }

  async lockEvent(): Promise<{ lockedAt: string }> {
    return withMutex(async () => {
      const db = readDbFromDisk();
      if (db.isLocked || db.status === 'LOCKED') {
        throw new AppError('The event is already permanently locked.', 409, 'ALREADY_LOCKED');
      }
      if (db.assignments.length !== STUDENT_COUNT || db.status !== 'GENERATED') {
        throw new AppError(
          'Generate and validate all 31 assignments before locking the event.',
          409,
          'NOT_GENERATED'
        );
      }

      assertAssignmentsIntegrity(db);

      const now = new Date().toISOString();
      db.isLocked = true;
      db.status = 'LOCKED';
      db.lockedAt = now;

      pushAudit(
        db,
        'admin',
        'EVENT_LOCKED',
        'Assignment database permanently locked. Students can now reveal their secret friend.'
      );
      writeDbToDisk(db);
      return { lockedAt: now };
    });
  }

  async resetEventPreLaunch(): Promise<void> {
    return withMutex(async () => {
      const db = readDbFromDisk();
      const revealedCount = db.students.filter((s) => s.hasRevealed).length;
      if (db.isLocked || db.status === 'LOCKED') {
        throw new AppError(
          'Reset is permanently disabled once the event is locked and launched.',
          403,
          'LOCKED_NO_RESET'
        );
      }
      if (revealedCount > 0) {
        throw new AppError(
          'Reset is forbidden after any student has revealed their assignment.',
          403,
          'ALREADY_REVEALED'
        );
      }

      db.assignments = [];
      db.status = 'SETUP';
      db.generatedAt = null;
      db.integrityHash = null;
      db.lastValidation = null;
      pushAudit(
        db,
        'admin',
        'PRE_LAUNCH_RESET',
        'Cleared pre-launch draft assignments. Student access codes were preserved.'
      );
      writeDbToDisk(db);
    });
  }
}
