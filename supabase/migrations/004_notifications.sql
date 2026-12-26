-- Outgoing patient messages (WhatsApp / SMS / email). Every message is a row first;
-- the server's sender picks queued rows up, so nothing is lost if a provider is down.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.patients(id) on delete set null,
  phone text check (phone is null or phone ~ '^\+\d{7,15}$'),
  email text,
  channel text not null check (channel in ('whatsapp', 'sms', 'email')),
  template text not null,                      -- booking_confirmed, reminder, report_ready, ...
  vars jsonb not null default '{}',
  body text not null,                          -- the exact text, for the staff log
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'failed', 'cancelled', 'not_sent')),
  provider text,
  provider_id text,
  error text,
  attempts int not null default 0,
  send_after timestamptz not null default now(),
  dedupe_key text unique,                      -- e.g. reminder:AH123456:whatsapp, so a message is never queued twice
  entity text,
  entity_id text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists notifications_due_idx on public.notifications(send_after) where status = 'queued';
create index if not exists notifications_created_idx on public.notifications(created_at desc);
create index if not exists notifications_entity_idx on public.notifications(entity, entity_id);
alter table public.notifications enable row level security;   -- server only, no public policy

-- Patients can turn off reminders and other non-essential messages.
alter table public.patients add column if not exists notify boolean not null default true;
