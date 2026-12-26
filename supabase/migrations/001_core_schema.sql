-- Alpine Hospital: core schema (Phase 2, step 1)
-- Access model: the website never queries these tables directly. Our Node server
-- uses the secret key. RLS is ON for every table; only non-sensitive public
-- data (departments, doctors, beds, OPD status, blood stock) gets a read policy.

create extension if not exists pgcrypto;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- catalogue ----------
create table public.departments (
  slug text primary key,
  name text not null,
  short text,
  sort int not null default 0
);

create table public.doctors (
  id text primary key,
  name text not null,
  dept text not null references public.departments(slug),
  title text,
  years int check (years >= 0),
  qualifications text[] not null default '{}',
  languages text[] not null default '{}',
  achievements text[] not null default '{}',
  intro text,
  opd_days text[] not null default '{}',
  fee int not null default 0 check (fee >= 0),
  photo_url text,
  featured boolean not null default false,
  accepting_bookings boolean not null default true,
  stats jsonb,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index doctors_dept_idx on public.doctors(dept);

-- ---------- people ----------
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  phone text unique check (phone ~ '^\+\d{7,15}$'),          -- E.164, verified by OTP
  name text,
  email text,
  google_id text unique,
  passport text unique,
  dob date,
  gender text check (gender in ('Female','Male','Other','Prefer not to say')),
  blood_group text,
  allergies text,
  emergency_name text,
  emergency_phone text,
  address text,
  abha_id text,
  is_international boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_login_at timestamptz
);

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  name text not null,
  relation text,
  age int check (age between 0 and 130),
  gender text,
  phone text,
  created_at timestamptz not null default now()
);
create index family_members_patient_idx on public.family_members(patient_id);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  staff_code text not null unique,
  name text not null,
  phone text unique check (phone ~ '^\+\d{7,15}$'),
  email text unique,
  role text not null check (role in ('admin','reception','doctor','lab')),
  doctor_id text references public.doctors(id),
  password_hash text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index staff_doctor_idx on public.staff(doctor_id);

-- ---------- appointments ----------
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('AH' || lpad((floor(random() * 1000000))::int::text, 6, '0')),
  patient_id uuid not null references public.patients(id) on delete restrict,
  family_member_id uuid references public.family_members(id) on delete set null,
  patient_name text not null,                       -- snapshot at booking time
  doctor_id text not null references public.doctors(id),
  slot_date date not null,
  slot_time time not null,
  mode text not null default 'in_person' check (mode in ('in_person','video')),
  reason text,
  token int,
  status text not null default 'booked' check (status in ('booked','arrived','completed','cancelled','no_show')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz
);
-- no double-booking: one live appointment per doctor per slot
create unique index appointments_slot_unique on public.appointments(doctor_id, slot_date, slot_time) where status <> 'cancelled';
create index appointments_patient_idx on public.appointments(patient_id);
create index appointments_family_idx on public.appointments(family_member_id);
create index appointments_day_idx on public.appointments(slot_date, status);

-- ---------- website requests (call back, ambulance, home care, blood, donors, international) ----------
create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('RQ' || upper(substr(md5(gen_random_uuid()::text), 1, 8))),
  type text not null,
  patient_id uuid references public.patients(id) on delete set null,
  name text,
  phone text,
  data jsonb not null default '{}',
  priority text not null default 'normal' check (priority in ('normal','urgent')),
  status text not null default 'new' check (status in ('new','in_progress','done')),
  assigned_to uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_requests_open_idx on public.service_requests(status, created_at desc);
create index service_requests_patient_idx on public.service_requests(patient_id);
create index service_requests_assigned_idx on public.service_requests(assigned_to);

-- ---------- lab reports (files live in a private storage bucket) ----------
create table public.lab_reports (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('LR-' || lpad((floor(random() * 100000))::int::text, 5, '0')),
  patient_id uuid references public.patients(id) on delete set null,
  patient_name text not null,
  phone text not null check (phone ~ '^\+\d{7,15}$'),
  test_name text not null,
  file_path text,
  status text not null default 'processing' check (status in ('processing','ready')),
  report_date date not null default current_date,
  uploaded_by uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lab_reports_phone_idx on public.lab_reports(phone);
create index lab_reports_patient_idx on public.lab_reports(patient_id);
create index lab_reports_uploaded_by_idx on public.lab_reports(uploaded_by);

-- ---------- live status ----------
create table public.beds (
  ward text primary key,
  free int not null check (free >= 0),
  total int not null check (total >= 0),
  sort int not null default 0,
  updated_at timestamptz not null default now(),
  constraint beds_free_le_total check (free <= total)
);
create table public.ops_status (
  id int primary key default 1 check (id = 1),     -- single row
  opd_wait_min int not null default 0 check (opd_wait_min >= 0),
  ambulances_ready int not null default 0 check (ambulances_ready >= 0),
  updated_at timestamptz not null default now()
);
create table public.blood_stock (
  blood_group text primary key,
  units int not null default 0 check (units >= 0),
  sort int not null default 0,
  updated_at timestamptz not null default now()
);

-- ---------- auth, consent, audit ----------
create table public.sessions (
  token_hash text primary key,                      -- sha256 of the cookie token, never the token itself
  patient_id uuid references public.patients(id) on delete cascade,
  staff_id uuid references public.staff(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint sessions_one_owner check ((patient_id is null) <> (staff_id is null))
);
create index sessions_patient_idx on public.sessions(patient_id);
create index sessions_staff_idx on public.sessions(staff_id);

create table public.otp_requests (
  id uuid primary key default gen_random_uuid(),
  provider_request_id text not null,
  phone text not null,
  channel text not null,
  purpose text not null default 'login',
  passport text,
  attempts int not null default 0,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index otp_requests_phone_idx on public.otp_requests(phone, created_at desc);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.patients(id) on delete set null,
  phone text,
  purpose text not null,
  policy_version text not null,
  given_at timestamptz not null default now()
);
create index consents_patient_idx on public.consents(patient_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_type text not null check (actor_type in ('patient','staff','system')),
  actor_id uuid,
  action text not null,
  entity text,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_entity_idx on public.audit_log(entity, entity_id);

-- ---------- updated_at triggers ----------
create trigger t_doctors before update on public.doctors for each row execute function public.touch_updated_at();
create trigger t_patients before update on public.patients for each row execute function public.touch_updated_at();
create trigger t_staff before update on public.staff for each row execute function public.touch_updated_at();
create trigger t_appointments before update on public.appointments for each row execute function public.touch_updated_at();
create trigger t_requests before update on public.service_requests for each row execute function public.touch_updated_at();
create trigger t_reports before update on public.lab_reports for each row execute function public.touch_updated_at();
create trigger t_beds before update on public.beds for each row execute function public.touch_updated_at();
create trigger t_ops before update on public.ops_status for each row execute function public.touch_updated_at();
create trigger t_blood before update on public.blood_stock for each row execute function public.touch_updated_at();

-- ---------- row level security ----------
alter table public.departments enable row level security;
alter table public.doctors enable row level security;
alter table public.patients enable row level security;
alter table public.family_members enable row level security;
alter table public.staff enable row level security;
alter table public.appointments enable row level security;
alter table public.service_requests enable row level security;
alter table public.lab_reports enable row level security;
alter table public.beds enable row level security;
alter table public.ops_status enable row level security;
alter table public.blood_stock enable row level security;
alter table public.sessions enable row level security;
alter table public.otp_requests enable row level security;
alter table public.consents enable row level security;
alter table public.audit_log enable row level security;

-- public, non-sensitive data may be read by anyone (no write policies at all)
create policy "public read" on public.departments for select to anon, authenticated using (true);
create policy "public read" on public.doctors for select to anon, authenticated using (true);
create policy "public read" on public.beds for select to anon, authenticated using (true);
create policy "public read" on public.ops_status for select to anon, authenticated using (true);
create policy "public read" on public.blood_stock for select to anon, authenticated using (true);
-- every other table: no policies → only the server (secret key) can read or write.

-- the private bucket for report PDFs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lab-reports', 'lab-reports', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;
