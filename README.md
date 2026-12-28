# New Year Secret Friend 2027

A modern, festive, privacy-first **Secret Friend Picker** web application built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, and a dual-mode secure backend (**AES-256-GCM Encrypted Local Vault** for instant local use + **Supabase PostgreSQL with Row Level Security** for cloud production).

---

## Core Guarantees

- **Exact 31-student class roster** registered verbatim (`#01` to `#31`).
- **Uniform random derangement** generated with Node.js CSPRNG (`crypto.randomInt`) — every student gives once, receives once, **0 self-matches**, **0 duplicates**, no single-cycle predictability.
- **Zero-leak privacy architecture**:
  - Students authenticate with **name + unique private access code** (`SF27-XXXX-XXXX`), stored only as salted `scrypt` hashes.
  - Signed, domain-separated `HttpOnly` session cookies (`student` vs `admin`).
  - No student ID is ever accepted via URL/query/body to read assignments (IDOR-proof).
  - Admin dashboard shows **participation status only** — never secret pairings.
  - Nothing secret is ever stored in frontend JS, public API responses, `localStorage`, or `sessionStorage`.
- **Permanent locking**:
  - `SETUP` → `GENERATED` (validated & sealed) → `LOCKED` (permanently immutable; reveals open).
  - Once locked, regeneration and reset are permanently blocked.
  - Concurrent or repeated reveal clicks return the exact same friend every time.

---

## Quick Start (Local Mode — Zero External Setup)

```bash
cd secret-friend-2027
npm install
npm run setup     # Creates .env.local with random secrets & prints ADMIN_PASSWORD
npm run dev       # Starts http://localhost:3000
```

1. Open **`http://localhost:3000/admin`** and sign in with the `ADMIN_PASSWORD` printed by `npm run setup`.
2. **Step 01:** Click **Issue Missing (31)** to generate unique student access codes. Download the CSV or print the cutout slips right away (plaintext codes are discarded immediately and never stored).
3. **Step 02:** Click **Generate Assignments** to create and mathematically validate the 31-student derangement.
4. **Step 03:** Click **Lock & Launch**, type `LOCK 2027`, and confirm.
5. Share **`http://localhost:3000`** (or your deployed URL) with the class — each student logs in with their name + private code and reveals their Secret Friend!

---

## Production Deployment (Supabase PostgreSQL + Vercel)

1. **Create a Supabase Project** and open the **SQL Editor**.
2. Paste and execute **`supabase/schema.sql`**. This creates:
   - `students` (pre-seeded with all 31 exact names)
   - `event_state` (`SETUP` → `GENERATED` → `LOCKED`)
   - `assignments` (`PRIMARY KEY (giver_id)`, `UNIQUE (receiver_id)`, `CHECK (giver_id <> receiver_id)`, plus an immutability trigger after lock)
   - `audit_logs`
   - Row Level Security **enabled on every table** with direct public access revoked
   - Hardened `SECURITY DEFINER` RPC functions
3. **Deploy to Vercel** (Root Directory: `secret-friend-2027`) with these **Environment Variables**:
   - `SESSION_SECRET` (64+ hex chars)
   - `DATA_ENCRYPTION_KEY` (64+ hex chars)
   - `ADMIN_PASSWORD` (strong private admin password)
   - `DATABASE_DRIVER=supabase`
   - `NEXT_PUBLIC_SUPABASE_URL` (your Supabase project URL)
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only — never add `NEXT_PUBLIC_`!)
   - `NEXT_PUBLIC_EVENT_TARGET_ISO=2027-01-01T00:00:00+05:30`

---

## Automated Security & Math Verification

Run the mathematical derangement stress test:

```bash
npm run verify
```

Run the full live end-to-end & security test suite against a running test server (note: this issues fresh test codes and locks the test database — run against a fresh test instance, NOT a live class event!):

```bash
TEST_BASE_URL=http://localhost:3000 ADMIN_PASSWORD=your-password npm run verify
```

---

## Project Structure

```text
secret-friend-2027/
├── app/
│   ├── page.tsx                  # Festive homepage (server-hydrated stats)
│   ├── login/page.tsx            # Secure student verification
│   ├── reveal/page.tsx           # Protected individual secret reveal
│   ├── admin/page.tsx            # Protected admin control center
│   └── api/
│       ├── event/status/route.ts
│       ├── students/list/route.ts
│       ├── auth/{student,admin,logout}/route.ts
│       ├── student/{me,reveal}/route.ts
│       └── admin/{status,codes,generate,lock,reset}/route.ts
├── components/
│   ├── FireworksCanvas.tsx       # 60fps golden fireworks & particles
│   ├── CountdownClock.tsx        # Animated New Year 2027 countdown/clock
│   ├── BrandHeader.tsx
│   ├── HomeClient.tsx
│   ├── LoginClient.tsx
│   ├── RevealClient.tsx
│   └── AdminClient.tsx
├── lib/
│   ├── students.ts               # Exact 31 students verbatim
│   ├── derangement.ts            # CSPRNG uniform derangement & validator
│   ├── security.ts               # scrypt, AES-256-GCM, HMAC cookies, rate limit
│   ├── errors.ts
│   ├── api-response.ts
│   ├── utils.ts
│   └── db/
│       ├── types.ts              # Zero-leak adapter interface
│       ├── local.ts              # Encrypted atomic local vault DB
│       ├── supabase.ts           # Supabase PostgreSQL adapter
│       └── index.ts              # Auto driver selection
├── supabase/schema.sql           # Production RLS schema + triggers + RPCs
└── scripts/
    ├── setup.mjs                 # Generates .env.local secrets
    └── verify-security.mjs       # Math + live E2E security verification
```
