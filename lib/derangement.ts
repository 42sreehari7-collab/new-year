import crypto from 'crypto';

export interface AssignmentPair {
  giverId: number;
  receiverId: number;
}

export interface DerangementValidationResult {
  valid: boolean;
  totalStudents: number;
  assignmentCount: number;
  uniqueGivers: number;
  uniqueRecipients: number;
  selfMatches: number;
  duplicatePairs: number;
  missingGivers: number[];
  missingRecipients: number[];
  unexpectedIds: number[];
  error?: string;
}

/**
 * Generates a mathematically uniform random derangement over `studentIds`
 * using Node.js CSPRNG (`crypto.randomInt`) and Fisher-Yates rejection sampling.
 *
 * Unlike Sattolo's algorithm (which only samples single n-cycles), rejection
 * sampling selects uniformly among ALL valid derangements D_n (including
 * multi-cycle pairings), making it impossible to deduce reverse pairs or chains.
 *
 * For n = 31, the acceptance probability is ~1/e (~36.8%), so expected retries < 3.
 */
export function generateSecureDerangement(studentIds: readonly number[]): AssignmentPair[] {
  const n = studentIds.length;
  if (n < 2) {
    throw new Error('At least 2 students are required to generate a derangement.');
  }

  const uniqueInput = new Set(studentIds);
  if (uniqueInput.size !== n) {
    throw new Error('Duplicate student IDs detected in input roster.');
  }

  const receivers = [...studentIds];
  const maxAttempts = 500;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    // Cryptographically secure Fisher-Yates shuffle
    for (let i = n - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      const tmp = receivers[i];
      receivers[i] = receivers[j];
      receivers[j] = tmp;
    }

    // Verify no fixed points (no self-matches)
    let hasFixedPoint = false;
    for (let i = 0; i < n; i++) {
      if (studentIds[i] === receivers[i]) {
        hasFixedPoint = true;
        break;
      }
    }

    if (!hasFixedPoint) {
      const pairs: AssignmentPair[] = studentIds.map((giverId, idx) => ({
        giverId,
        receiverId: receivers[idx],
      }));

      const check = validateAssignments(studentIds, pairs);
      if (!check.valid) {
        throw new Error(`Generated derangement failed validation: ${check.error}`);
      }
      return pairs;
    }
  }

  throw new Error('Failed to generate a valid derangement within safety iteration limit.');
}

/**
 * Exhaustively validates a list of Secret Friend assignments.
 */
export function validateAssignments(
  expectedStudentIds: readonly number[],
  pairs: readonly AssignmentPair[]
): DerangementValidationResult {
  const expectedSet = new Set(expectedStudentIds);
  const giverSet = new Set<number>();
  const receiverSet = new Set<number>();
  const pairKeySet = new Set<string>();
  const unexpectedSet = new Set<number>();

  let selfMatches = 0;
  let duplicatePairs = 0;

  for (const pair of pairs) {
    if (!expectedSet.has(pair.giverId)) unexpectedSet.add(pair.giverId);
    if (!expectedSet.has(pair.receiverId)) unexpectedSet.add(pair.receiverId);

    if (pair.giverId === pair.receiverId) {
      selfMatches++;
    }

    const pairKey = `${pair.giverId}:${pair.receiverId}`;
    if (pairKeySet.has(pairKey)) {
      duplicatePairs++;
    }
    pairKeySet.add(pairKey);

    giverSet.add(pair.giverId);
    receiverSet.add(pair.receiverId);
  }

  const missingGivers = expectedStudentIds.filter((id) => !giverSet.has(id));
  const missingRecipients = expectedStudentIds.filter((id) => !receiverSet.has(id));
  const unexpectedIds = Array.from(unexpectedSet).sort((a, b) => a - b);

  const errors: string[] = [];
  if (pairs.length !== expectedStudentIds.length) {
    errors.push(`Expected ${expectedStudentIds.length} assignments, found ${pairs.length}.`);
  }
  if (giverSet.size !== expectedStudentIds.length) {
    errors.push(`Expected ${expectedStudentIds.length} unique givers, found ${giverSet.size}.`);
  }
  if (receiverSet.size !== expectedStudentIds.length) {
    errors.push(
      `Expected ${expectedStudentIds.length} unique recipients, found ${receiverSet.size}.`
    );
  }
  if (selfMatches > 0) {
    errors.push(`Detected ${selfMatches} self-assignment(s).`);
  }
  if (duplicatePairs > 0) {
    errors.push(`Detected ${duplicatePairs} duplicate pair(s).`);
  }
  if (missingGivers.length > 0) {
    errors.push(`Missing givers: ${missingGivers.join(', ')}.`);
  }
  if (missingRecipients.length > 0) {
    errors.push(`Missing recipients: ${missingRecipients.join(', ')}.`);
  }
  if (unexpectedIds.length > 0) {
    errors.push(`Unexpected IDs: ${unexpectedIds.join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    totalStudents: expectedStudentIds.length,
    assignmentCount: pairs.length,
    uniqueGivers: giverSet.size,
    uniqueRecipients: receiverSet.size,
    selfMatches,
    duplicatePairs,
    missingGivers,
    missingRecipients,
    unexpectedIds,
    error: errors.length > 0 ? errors.join(' ') : undefined,
  };
}

/**
 * Computes a keyed HMAC-SHA256 integrity seal over sorted canonical pairings.
 * Allows verifying the assignment set was not altered without storing/exposing plaintext pairings.
 */
export function computeIntegrityHash(pairs: readonly AssignmentPair[], secret: string): string {
  const canonical = [...pairs]
    .sort((a, b) => a.giverId - b.giverId)
    .map((p) => `${p.giverId}->${p.receiverId}`)
    .join('|');

  return crypto.createHmac('sha256', secret).update(`sf27-integrity:${canonical}`).digest('hex');
}
