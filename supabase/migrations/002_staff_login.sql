-- Staff sign-in: lock an account for 15 minutes after 5 wrong passwords.
alter table public.staff
  add column if not exists failed_logins int not null default 0,
  add column if not exists locked_until timestamptz,
  add column if not exists password_set_at timestamptz,
  add column if not exists last_login_at timestamptz;

-- staff panel lists requests newest first, filtered by status
create index if not exists service_requests_created_idx on public.service_requests(created_at desc);
