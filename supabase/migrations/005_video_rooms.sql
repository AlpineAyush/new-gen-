-- Private meeting room for video consultations (random name; only shown to the patient and staff).
alter table public.appointments add column if not exists video_room text unique;
