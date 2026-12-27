-- Patient & visitor feedback from the website's floating Feedback button.
-- Can be anonymous. "serious" marks reports of mistreatment, abuse or safety problems,
-- which the staff panel shows first and in red.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('FB' || upper(substr(md5(gen_random_uuid()::text), 1, 8))),
  category text not null,
  rating smallint check (rating between 1 and 5),
  message text not null check (char_length(message) between 10 and 2000),
  about text,                                   -- doctor, staff member or department, if given
  visit_date date,
  anonymous boolean not null default false,
  name text,
  phone text check (phone is null or phone ~ '^\d{10}$'),
  wants_reply boolean not null default false,
  serious boolean not null default false,
  page text,                                    -- website page it was sent from
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved')),
  staff_note text,
  handled_by uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists feedback_open_idx on public.feedback(status, serious desc, created_at desc);
create index if not exists feedback_created_idx on public.feedback(created_at desc);
alter table public.feedback enable row level security;   -- server only, no public policy
create trigger t_feedback before update on public.feedback for each row execute function public.touch_updated_at();
