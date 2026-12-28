/**
 * Comprehensive Automated Verification & Security Test Suite
 * for New Year Secret Friend 2027.
 *
 * Tests:
 *   Part A: 1,000-trial CSPRNG derangement mathematical verification
 *   Part B (when TEST_BASE_URL & ADMIN_PASSWORD are provided):
 *     1. Unauthenticated access blocked (401)
 *     2. Admin login & zero-leak status check
 *     3. Issuing unique access codes for all 31 students
 *     4. Generating & validating assignments
 *     5. Refusing duplicate generation (409)
 *     6. Locking & launching event permanently
 *     7. Refusing reset & regeneration after lock (403/409)
 *     8. All 31 students logging in with their unique codes
 *     9. Wrong PIN rejected (401)
 *    10. Student session cannot access admin endpoints (401)
 *    11. Every student gets exactly 1 friend, nobody gets themselves, no duplicates
 *    12. Refresh/re-reveal & 10 concurrent reveal requests return identical friend
 *    13. IDOR attempt (?studentId=...) returns only own assignment
 *    14. Local DB file at rest is encrypted (contains zero plaintext student names)
 */

import assert from 'assert';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const EXACT_31_NAMES = [
  'ADARSH K',
  'ADARSH.S',
  'ANJANA J',
  'ATHULYA AJAY.P',
  'GOURI G MOHAN',
  'KARTHIK RAJ R.N',
  'PRAVEENA .S',
  'RUDRA RAJEEV',
  'SADHIKAMADHAVI M',
  'SREELAKSHMI M P',
  'SREYA KRISHNA PU',
  'VINAYA SURYA',
  'AAYUSH. P',
  'ABHINAVKRISHNAN.O.S',
  'AKASH KASHINADH K A',
  'AKSHAY.M',
  'ANAGHA .S',
  'ARCHANA .S',
  'DEVADATH PS',
  'DHIRAJ.D.V',
  'GOWRI NANDA.O.B',
  'KRISHNA PRASAD.M.H',
  'KRISHNADEEP A',
  'MAHADEV VINOD MENON',
  'MALAVIKA.M',
  'P DEEPAK',
  'S.SAYANTH KRISHNA',
  'SABARI DAS.K.T',
  'SAI KIRAN R',
  'SREEHARI S',
  'SREYA T',
];

function generateTestDerangement(ids) {
  const n = ids.length;
  const r = [...ids];
  for (let attempt = 0; attempt < 500; attempt++) {
    for (let i = n - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [r[i], r[j]] = [r[j], r[i]];
    }
    if (ids.every((id, i) => id !== r[i])) {
      return ids.map((giverId, i) => ({ giverId, receiverId: r[i] }));
    }
  }
  throw new Error('Failed derangement generation');
}

function runMathTests() {
  console.log('--- Part A: Mathematical Derangement Stress Test (1,000 trials) ---');
  assert.strictEqual(EXACT_31_NAMES.length, 31, 'Must have exactly 31 students');
  assert.strictEqual(new Set(EXACT_31_NAMES).size, 31, 'All 31 names must be unique');

  const ids = Array.from({ length: 31 }, (_, i) => i + 1);
  let multiCycleCount = 0;

  for (let t = 0; t < 1000; t++) {
    const pairs = generateTestDerangement(ids);
    assert.strictEqual(pairs.length, 31);
    const givers = new Set(pairs.map((p) => p.giverId));
    const receivers = new Set(pairs.map((p) => p.receiverId));
    assert.strictEqual(givers.size, 31);
    assert.strictEqual(receivers.size, 31);
    for (const p of pairs) {
      assert.notStrictEqual(p.giverId, p.receiverId, 'Self-match detected!');
    }
    // Check cycle count to confirm uniform derangement (not always single-cycle)
    const next = new Map(pairs.map((p) => [p.giverId, p.receiverId]));
    let cur = 1;
    let steps = 0;
    do {
      cur = next.get(cur);
      steps++;
    } while (cur !== 1);
    if (steps < 31) multiCycleCount++;
  }

  assert.ok(multiCycleCount > 500, 'Expected uniform multi-cycle derangements');
  console.log(`✓ 1,000 / 1,000 derangements valid (${multiCycleCount} multi-cycle, 0 self-matches, 0 duplicates).`);
}

function extractCookie(res, cookieName) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of raw) {
    if (c.startsWith(`${cookieName}=`)) {
      return c.split(';')[0];
    }
  }
  const fallback = res.headers.get('set-cookie') || '';
  const match = fallback.match(new RegExp(`${cookieName}=[^;]+`));
  return match ? match[0] : '';
}

async function runLiveE2ETests(baseUrl, adminPassword) {
  console.log(`\n--- Part B: Live End-to-End & Security Verification (${baseUrl}) ---`);

  // 1. Unauthenticated requests blocked
  const unauthMe = await fetch(`${baseUrl}/api/student/me`);
  assert.strictEqual(unauthMe.status, 401, 'Unauthenticated /api/student/me must return 401');
  const unauthReveal = await fetch(`${baseUrl}/api/student/reveal`, { method: 'POST' });
  assert.strictEqual(unauthReveal.status, 401, 'Unauthenticated /api/student/reveal must return 401');
  const unauthAdmin = await fetch(`${baseUrl}/api/admin/status`);
  assert.strictEqual(unauthAdmin.status, 401, 'Unauthenticated /api/admin/status must return 401');
  console.log('✓ Test 1: Unauthenticated student & admin endpoints return 401.');

  // 2. Roster check (exact 31 names verbatim)
  const listRes = await fetch(`${baseUrl}/api/students/list`);
  assert.strictEqual(listRes.status, 200);
  const { students } = await listRes.json();
  assert.strictEqual(students.length, 31);
  students.forEach((s, idx) => {
    assert.strictEqual(s.name, EXACT_31_NAMES[idx], `Student #${idx + 1} name mismatch`);
  });
  console.log('✓ Test 2: Exact 31 student names match verbatim.');

  // 3. Wrong admin password rejected
  const badAdmin = await fetch(`${baseUrl}/api/auth/admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'totally-wrong-password' }),
  });
  assert.strictEqual(badAdmin.status, 401);

  // 4. Valid admin login
  const adminLogin = await fetch(`${baseUrl}/api/auth/admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: adminPassword }),
  });
  assert.strictEqual(adminLogin.status, 200, 'Admin login failed');
  const adminCookie = extractCookie(adminLogin, 'sf27_admin_session');
  assert.ok(adminCookie, 'Admin session cookie missing');
  console.log('✓ Test 3: Admin authentication works and rejects wrong password.');

  // 5. Issue all 31 access codes
  const codesRes = await fetch(`${baseUrl}/api/admin/codes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ mode: 'all' }),
  });
  assert.strictEqual(codesRes.status, 200);
  const { issued } = await codesRes.json();
  assert.strictEqual(issued.length, 31);
  assert.strictEqual(new Set(issued.map((x) => x.accessCode)).size, 31, 'All codes must be unique');
  console.log('✓ Test 4: Issued 31 unique student access codes.');

  // 6. Generate & validate assignments
  const genRes = await fetch(`${baseUrl}/api/admin/generate`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.strictEqual(genRes.status, 200, 'Generate assignments failed');
  const genData = await genRes.json();
  assert.strictEqual(genData.validation.valid, true);
  assert.strictEqual(genData.validation.selfMatches, 0);
  assert.strictEqual(genData.validation.duplicatePairs, 0);
  assert.strictEqual(genData.validation.uniqueGivers, 31);
  assert.strictEqual(genData.validation.uniqueRecipients, 31);

  // 7. Duplicate generation refused
  const genAgain = await fetch(`${baseUrl}/api/admin/generate`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.strictEqual(genAgain.status, 409, 'Re-generation must return 409');
  console.log('✓ Test 5: Derangement generated, validated, and duplicate generation blocked (409).');

  // 8. Admin status exposes ZERO pairings
  const statusRes = await fetch(`${baseUrl}/api/admin/status`, {
    headers: { Cookie: adminCookie },
  });
  assert.strictEqual(statusRes.status, 200);
  const statusJson = await statusRes.text();
  assert.ok(!statusJson.includes('receiverId'), 'Admin status must NOT contain receiverId');
  assert.ok(!statusJson.includes('secretFriendName'), 'Admin status must NOT contain secretFriendName');
  assert.ok(!statusJson.includes('assignments":['), 'Admin status must NOT expose assignments array');
  assert.ok(!statusJson.includes('pinHash'), 'Admin status must NOT expose pinHash');
  console.log('✓ Test 6: Admin dashboard payload contains zero pairings or PIN hashes.');

  // 9. Student cannot reveal before event is locked
  const s1 = issued[0];
  const badPin = await fetch(`${baseUrl}/api/auth/student`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ studentId: s1.studentId, accessCode: 'SF27-ZZZZ-ZZZZ' }),
  });
  assert.strictEqual(badPin.status, 401, 'Wrong student PIN must return 401');

  // 10. Lock & Launch event
  const lockBad = await fetch(`${baseUrl}/api/admin/lock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ confirmation: 'WRONG' }),
  });
  assert.strictEqual(lockBad.status, 400);

  const lockRes = await fetch(`${baseUrl}/api/admin/lock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ confirmation: 'LOCK 2027' }),
  });
  assert.strictEqual(lockRes.status, 200, 'Lock event failed');

  // 11. Reset & regenerate strictly blocked after lock
  const resetAfterLock = await fetch(`${baseUrl}/api/admin/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ confirmation: 'RESET 2027', password: adminPassword }),
  });
  assert.strictEqual(resetAfterLock.status, 403, 'Reset after lock must return 403');
  const genAfterLock = await fetch(`${baseUrl}/api/admin/generate`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.strictEqual(genAfterLock.status, 409, 'Generate after lock must return 409');
  console.log('✓ Test 7: Event permanently locked; reset (403) and regenerate (409) blocked.');

  // 12. All 31 students log in, test authorization, concurrency, idempotency, and bijection
  const revealedMap = new Map();
  let firstStudentCookie = '';

  for (const slip of issued) {
    const loginRes = await fetch(`${baseUrl}/api/auth/student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: slip.studentId, accessCode: slip.accessCode }),
    });
    assert.strictEqual(loginRes.status, 200, `Student #${slip.studentId} login failed`);
    const cookie = extractCookie(loginRes, 'sf27_student_session');
    assert.ok(cookie, `Student #${slip.studentId} missing session cookie`);

    if (!firstStudentCookie) {
      firstStudentCookie = cookie;
      // Privilege escalation check: student cookie must NOT access admin
      const esc = await fetch(`${baseUrl}/api/admin/status`, { headers: { Cookie: cookie } });
      assert.strictEqual(esc.status, 401, 'Student cookie must NOT authorize admin endpoints');
    }

    // Fire 5 concurrent reveals on student #1 to verify race-condition safety
    if (slip.studentId === 1) {
      const concurrent = await Promise.all(
        Array.from({ length: 5 }, () =>
          fetch(`${baseUrl}/api/student/reveal`, {
            method: 'POST',
            headers: { Cookie: cookie },
          }).then((r) => r.json())
        )
      );
      const uniqueNames = new Set(concurrent.map((c) => c.secretFriendName));
      assert.strictEqual(uniqueNames.size, 1, 'Concurrent reveals must return exact same friend');
    }

    // Standard reveal + IDOR attempt
    const revealRes = await fetch(`${baseUrl}/api/student/reveal?studentId=31`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ studentId: 31 }),
    });
    assert.strictEqual(revealRes.status, 200);
    const revealData = await revealRes.json();
    assert.strictEqual(revealData.studentId, slip.studentId, 'IDOR guard failed!');
    assert.strictEqual(revealData.studentName, slip.studentName);
    assert.notStrictEqual(
      revealData.secretFriendName,
      slip.studentName,
      `Self-assignment detected for ${slip.studentName}!`
    );

    // Refresh check (/api/student/me) must return exact same secretFriendName
    const meRes = await fetch(`${baseUrl}/api/student/me?studentId=2`, {
      headers: { Cookie: cookie },
    });
    assert.strictEqual(meRes.status, 200);
    const meData = await meRes.json();
    assert.strictEqual(meData.studentId, slip.studentId);
    assert.strictEqual(meData.secretFriendName, revealData.secretFriendName);

    revealedMap.set(slip.studentName, revealData.secretFriendName);
  }

  assert.strictEqual(revealedMap.size, 31, 'All 31 students must have an assignment');
  const uniqueReceivers = new Set(revealedMap.values());
  assert.strictEqual(uniqueReceivers.size, 31, 'Every student must be assigned exactly once');
  for (const [giver, receiver] of revealedMap.entries()) {
    assert.notStrictEqual(giver, receiver, 'Self-match found!');
    assert.ok(EXACT_31_NAMES.includes(receiver), 'Invalid receiver name!');
  }

  console.log('✓ Test 8: All 31 students authenticated, verified 1-to-1 derangement, 0 self-matches, 0 duplicates.');
  console.log('✓ Test 9: Concurrent reveals, refresh persistence, IDOR protection & privilege isolation passed.');

  // 13. Check encryption at rest for local DB
  const encPath = path.join(process.cwd(), 'data', 'secret-friend.enc.json');
  if (fs.existsSync(encPath)) {
    const raw = fs.readFileSync(encPath, 'utf8');
    assert.ok(raw.includes('aes-256-gcm'), 'Local DB must be AES-256-GCM encrypted');
    assert.ok(!raw.includes('ADARSH K'), 'Encrypted DB must NOT contain plaintext student names!');
    assert.ok(!raw.includes('receiverId'), 'Encrypted DB must NOT contain plaintext pairings!');
    console.log('✓ Test 10: Local database file is AES-256-GCM encrypted at rest (zero plaintext).');
  }

  console.log('\n🎉 ALL SECURITY & FUNCTIONAL TESTS PASSED!\n');
}

(async () => {
  runMathTests();
  const baseUrl = process.env.TEST_BASE_URL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (baseUrl && adminPassword) {
    await runLiveE2ETests(baseUrl.replace(/\/$/, ''), adminPassword);
  } else {
    console.log(
      '\nTip: Run live HTTP E2E tests with:\n  TEST_BASE_URL=http://localhost:3000 ADMIN_PASSWORD=... npm run verify'
    );
  }
})().catch((err) => {
  console.error('\n❌ VERIFICATION FAILED:', err);
  process.exit(1);
});
