-- ==============================================================================
-- New Year Secret Friend 2027 — Supabase / PostgreSQL Hardened Schema
--
-- Security Architecture:
--   1. Row Level Security (RLS) is ENABLED on every table.
--   2. NO public (anon / authenticated) policies grant SELECT on `assignments`
--      or `students.pin_hash` / `students.pin_salt`.
--   3. All mutations occur exclusively through server-side service role calls
--      to atomic SECURITY DEFINER RPC functions.
--   4. Database constraints enforce 1-to-1 bijection & zero self-assignments.
--   5. Database trigger blocks UPDATE/DELETE on `assignments` once locked.
-- ==============================================================================

create extension if not exists pgcrypto;

-- 1. Students Table (Exact 31 students pre-seeded below)
create table if not exists public.students (
  id integer primary key check (id between 1 and 31),
  name text not null unique,
  pin_hash text,
  pin_salt text,
  access_code_issued_at timestamptz,
  has_logged_in boolean not null default false,
  last_login_at timestamptz,
  has_revealed boolean not null default false,
  revealed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 2. Event Lifecycle Singleton Table
create table if not exists public.event_state (
  id integer primary key default 1 check (id = 1),
  status text not null default 'SETUP' check (status in ('SETUP', 'GENERATED', 'LOCKED')),
  is_locked boolean not null default false,
  generated_at timestamptz,
  locked_at timestamptz,
  integrity_hash text,
  last_validation jsonb,
  updated_at timestamptz not null default now()
);

insert into public.event_state (id, status, is_locked)
values (1, 'SETUP', false)
on conflict (id) do nothing;

-- 3. Secret Assignments Table (Strict Derangement Constraints)
create table if not exists public.assignments (
  giver_id integer primary key references public.students(id) on delete restrict,
  receiver_id integer not null unique references public.students(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint no_self_assignment check (giver_id <> receiver_id)
);

-- 4. Privacy-Safe Audit Logs (NEVER store pairings in detail)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor text not null check (actor in ('admin', 'student', 'system')),
  action text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

-- ==============================================================================
-- Seed Exact 31 Students Verbatim
-- ==============================================================================

insert into public.students (id, name) values
  (1, 'ADARSH K'),
  (2, 'ADARSH.S'),
  (3, 'ANJANA J'),
  (4, 'ATHULYA AJAY.P'),
  (5, 'GOURI G MOHAN'),
  (6, 'KARTHIK RAJ R.N'),
  (7, 'PRAVEENA .S'),
  (8, 'RUDRA RAJEEV'),
  (9, 'SADHIKAMADHAVI M'),
  (10, 'SREELAKSHMI M P'),
  (11, 'SREYA KRISHNA PU'),
  (12, 'VINAYA SURYA'),
  (13, 'AAYUSH. P'),
  (14, 'ABHINAVKRISHNAN.O.S'),
  (15, 'AKASH KASHINADH K A'),
  (16, 'AKSHAY.M'),
  (17, 'ANAGHA .S'),
  (18, 'ARCHANA .S'),
  (19, 'DEVADATH PS'),
  (20, 'DHIRAJ.D.V'),
  (21, 'GOWRI NANDA.O.B'),
  (22, 'KRISHNA PRASAD.M.H'),
  (23, 'KRISHNADEEP A'),
  (24, 'MAHADEV VINOD MENON'),
  (25, 'MALAVIKA.M'),
  (26, 'P DEEPAK'),
  (27, 'S.SAYANTH KRISHNA'),
  (28, 'SABARI DAS.K.T'),
  (29, 'SAI KIRAN R'),
  (30, 'SREEHARI S'),
  (31, 'SREYA T')
on conflict (id) do nothing;

-- ==============================================================================
-- Immutability Trigger: Block ANY modification to assignments after locking
-- ==============================================================================

create or replace function public.prevent_locked_assignment_mutation()
returns trigger
language plpgsql
as $$
declare
  v_locked boolean;
begin
  select is_locked into v_locked from public.event_state where id = 1;
  if v_locked is true then
    raise exception 'EVENT_LOCKED: Assignments are permanently immutable after locking.';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_prevent_locked_assignment_mutation on public.assignments;
create trigger trg_prevent_locked_assignment_mutation
before insert or update or delete on public.assignments
for each row
execute function public.prevent_locked_assignment_mutation();

-- ==============================================================================
-- Row Level Security (Deny ALL direct client access)
-- ==============================================================================

alter table public.students enable row level security;
alter table public.event_state enable row level security;
alter table public.assignments enable row level security;
alter table public.audit_logs enable row level security;

-- Explicitly revoke direct access from public roles (service_role bypasses RLS server-side)
revoke all on public.students from anon, authenticated;
revoke all on public.event_state from anon, authenticated;
revoke all on public.assignments from anon, authenticated;
revoke all on public.audit_logs from anon, authenticated;

-- Explicitly grant server-side access to service_role
grant usage on schema public to service_role;
grant select, insert, update, delete on public.students to service_role;
grant select, insert, update, delete on public.event_state to service_role;
grant select, insert, update, delete on public.assignments to service_role;
grant select, insert, update, delete on public.audit_logs to service_role;

-- ==============================================================================
-- Atomic SECURITY DEFINER RPC Functions (Server-Side Service Role Only)
-- ==============================================================================

-- 1. Save validated 31-student derangement atomically (once only)
create or replace function public.generate_derangement_assignments(
  p_assignments jsonb,
  p_integrity_hash text,
  p_validation jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state public.event_state%rowtype;
  v_count integer;
  v_self integer;
  v_givers integer;
  v_receivers integer;
begin
  select * into v_state from public.event_state where id = 1 for update;

  if v_state.is_locked then
    raise exception 'EVENT_LOCKED';
  end if;

  if v_state.status = 'GENERATED' or exists (select 1 from public.assignments) then
    raise exception 'ALREADY_GENERATED';
  end if;

  insert into public.assignments (giver_id, receiver_id)
  select
    (elem->>'giver_id')::integer,
    (elem->>'receiver_id')::integer
  from jsonb_array_elements(p_assignments) as elem;

  select count(*),
         count(*) filter (where giver_id = receiver_id),
         count(distinct giver_id),
         count(distinct receiver_id)
  into v_count, v_self, v_givers, v_receivers
  from public.assignments;

  if v_count <> 31 or v_self <> 0 or v_givers <> 31 or v_receivers <> 31 then
    raise exception 'INVALID_DERANGEMENT: count=%, self=%, givers=%, receivers=%',
      v_count, v_self, v_givers, v_receivers;
  end if;

  update public.event_state
  set status = 'GENERATED',
      generated_at = now(),
      integrity_hash = p_integrity_hash,
      last_validation = p_validation,
      updated_at = now()
  where id = 1;

  insert into public.audit_logs (actor, action, detail)
  values (
    'admin',
    'ASSIGNMENTS_GENERATED',
    'Generated and validated 31 unique derangement assignments (0 self-matches, 0 duplicates).'
  );
end;
$$;

-- 2. Permanently lock event and open reveal to authenticated students
create or replace function public.lock_event()
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state public.event_state%rowtype;
  v_count integer;
  v_now timestamptz := now();
begin
  select * into v_state from public.event_state where id = 1 for update;

  if v_state.is_locked or v_state.status = 'LOCKED' then
    raise exception 'ALREADY_LOCKED';
  end if;

  select count(*) into v_count from public.assignments;
  if v_count <> 31 or v_state.status <> 'GENERATED' then
    raise exception 'NOT_GENERATED';
  end if;

  update public.event_state
  set status = 'LOCKED',
      is_locked = true,
      locked_at = v_now,
      updated_at = v_now
  where id = 1;

  insert into public.audit_logs (actor, action, detail)
  values (
    'admin',
    'EVENT_LOCKED',
    'Assignment database permanently locked. Students can now reveal their secret friend.'
  );

  return v_now;
end;
$$;

-- 3. Idempotent, concurrency-safe single-student reveal
create or replace function public.reveal_assignment_for_student(p_student_id integer)
returns table (
  giver_id integer,
  giver_name text,
  receiver_name text,
  revealed_at timestamptz,
  was_already_revealed boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_locked boolean;
  v_student public.students%rowtype;
  v_receiver_id integer;
  v_receiver_name text;
  v_already boolean;
  v_ts timestamptz;
begin
  select is_locked into v_locked from public.event_state where id = 1;
  if v_locked is not true then
    raise exception 'EVENT_NOT_LOCKED';
  end if;

  -- Lock the student's row so concurrent reveals are completely serialized
  select * into v_student from public.students where id = p_student_id for update;
  if not found then
    raise exception 'STUDENT_NOT_FOUND';
  end if;

  select a.receiver_id into v_receiver_id
  from public.assignments a
  where a.giver_id = p_student_id;

  if v_receiver_id is null or v_receiver_id = p_student_id then
    raise exception 'INVALID_ASSIGNMENT';
  end if;

  select name into v_receiver_name from public.students where id = v_receiver_id;

  v_already := v_student.has_revealed and v_student.revealed_at is not null;
  if v_already then
    v_ts := v_student.revealed_at;
  else
    v_ts := now();
    update public.students
    set has_revealed = true, revealed_at = v_ts
    where id = p_student_id;

    insert into public.audit_logs (actor, action, detail)
    values (
      'student',
      'ASSIGNMENT_REVEALED',
      format('Roll #%s revealed their secret friend.', lpad(p_student_id::text, 2, '0'))
    );
  end if;

  return query select v_student.id, v_student.name, v_receiver_name, v_ts, v_already;
end;
$$;

-- 4. Protected pre-launch reset (strictly refused once locked or any reveal occurred)
create or replace function public.reset_event_pre_launch()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state public.event_state%rowtype;
  v_revealed integer;
begin
  select * into v_state from public.event_state where id = 1 for update;
  if v_state.is_locked or v_state.status = 'LOCKED' then
    raise exception 'LOCKED_NO_RESET';
  end if;

  select count(*) into v_revealed from public.students where has_revealed = true;
  if v_revealed > 0 then
    raise exception 'ALREADY_REVEALED';
  end if;

  delete from public.assignments;

  update public.event_state
  set status = 'SETUP',
      generated_at = null,
      integrity_hash = null,
      last_validation = null,
      updated_at = now()
  where id = 1;

  insert into public.audit_logs (actor, action, detail)
  values (
    'admin',
    'PRE_LAUNCH_RESET',
    'Cleared pre-launch draft assignments. Student access codes were preserved.'
  );
end;
$$;

revoke execute on function public.generate_derangement_assignments(jsonb, text, jsonb) from anon, authenticated, public;
revoke execute on function public.lock_event() from anon, authenticated, public;
revoke execute on function public.reveal_assignment_for_student(integer) from anon, authenticated, public;
revoke execute on function public.reset_event_pre_launch() from anon, authenticated, public;

grant execute on function public.generate_derangement_assignments(jsonb, text, jsonb) to service_role;
grant execute on function public.lock_event() to service_role;
grant execute on function public.reveal_assignment_for_student(integer) to service_role;
grant execute on function public.reset_event_pre_launch() to service_role;
