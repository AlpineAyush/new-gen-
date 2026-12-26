-- Lab reports: category (for the Pathology / Radiology filter) and file details.
alter table public.lab_reports
  add column if not exists category text not null default 'Pathology' check (category in ('Pathology', 'Radiology', 'Cardiology', 'Other')),
  add column if not exists file_size int check (file_size is null or file_size between 1 and 10485760),
  add column if not exists ready_at timestamptz;
