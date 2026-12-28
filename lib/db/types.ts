import type { DerangementValidationResult } from '../derangement';

export type EventStatus = 'SETUP' | 'GENERATED' | 'LOCKED';

export type DatabaseDriverName = 'local' | 'supabase';

export interface PublicEventSummary {
  status: EventStatus;
  totalStudents: number;
  revealedCount: number;
  isLocked: boolean;
  assignmentsReady: boolean;
  generatedAt: string | null;
  lockedAt: string | null;
}

export interface StudentLoginListItem {
  id: number;
  name: string;
}

export interface StudentOwnStatus {
  studentId: number;
  studentName: string;
  eventStatus: EventStatus;
  hasRevealed: boolean;
  revealedAt: string | null;
  /** ONLY populated when the authenticated student themselves has already revealed. */
  secretFriendName: string | null;
}

export interface AdminStudentStatusRow {
  id: number;
  name: string;
  hasAccessCode: boolean;
  accessCodeIssuedAt: string | null;
  hasLoggedIn: boolean;
  lastLoginAt: string | null;
  hasRevealed: boolean;
  revealedAt: string | null;
}

export interface AdminDashboardSnapshot {
  driver: DatabaseDriverName;
  status: EventStatus;
  isLocked: boolean;
  totalStudents: number;
  codesIssuedCount: number;
  loggedInCount: number;
  revealedCount: number;
  integrityHashPreview: string | null;
  generatedAt: string | null;
  lockedAt: string | null;
  lastValidation: DerangementValidationResult | null;
  students: AdminStudentStatusRow[];
  auditLogs: AuditLogItem[];
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  actor: 'admin' | 'student' | 'system';
  action: string;
  detail: string;
}

export interface IssuedAccessCodeSlip {
  studentId: number;
  studentName: string;
  accessCode: string;
}

/**
 * Strict Zero-Leak Database Adapter Interface.
 *
 * By design, this interface contains NO method to list, export, or query
 * another student's secret assignment. The receiver name can ONLY be read
 * inside `revealOwnAssignment` for the currently authenticated student ID.
 */
export interface SecretFriendDB {
  readonly driver: DatabaseDriverName;

  getPublicEventSummary(): Promise<PublicEventSummary>;
  listStudentLoginNames(): Promise<StudentLoginListItem[]>;

  verifyStudentCredentials(
    studentId: number,
    rawAccessCode: string
  ): Promise<{ ok: boolean; studentName?: string; reason?: string }>;

  getOwnStudentStatus(authenticatedStudentId: number): Promise<StudentOwnStatus>;

  /**
   * Idempotently reveals and permanently records the authenticated student's
   * pre-generated assignment. Concurrent calls MUST return the exact same friend.
   */
  revealOwnAssignment(authenticatedStudentId: number): Promise<{
    studentId: number;
    studentName: string;
    secretFriendName: string;
    revealedAt: string;
    wasAlreadyRevealed: boolean;
  }>;

  getAdminSnapshot(): Promise<AdminDashboardSnapshot>;

  issueAccessCodes(options: {
    mode: 'missing' | 'all' | 'single';
    studentId?: number;
  }): Promise<IssuedAccessCodeSlip[]>;

  /**
   * Generates all 31 derangement assignments once and stores them securely.
   * Refuses if assignments already exist or event is locked.
   */
  generateAssignments(): Promise<{
    validation: DerangementValidationResult;
    integrityHashPreview: string;
    generatedAt: string;
  }>;

  /**
   * Permanently locks the event and opens reveal to authenticated students.
   */
  lockEvent(): Promise<{ lockedAt: string }>;

  /**
   * Resets assignments ONLY before the event is locked and before any student has revealed.
   */
  resetEventPreLaunch(): Promise<void>;
}
