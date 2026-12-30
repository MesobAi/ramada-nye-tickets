-- ============================================================================
-- 1. Date change: move event from 31 Dec 2026 to Sunday, 3 Jan 2027 (EAT)
--    and update Late Registration window to open on 3 Jan 2027 (00:00 EAT).
-- 2. Referrals: add optional referrer_name & referrer_phone to bookings
--    while keeping all existing bookings, payments, tickets, and QR tokens.
-- ============================================================================

update public.event_settings
   set starts_at = '2027-01-03T18:00:00+03:00',
       ends_at   = '2027-01-04T00:00:00+03:00'
 where id = 1;

update public.ticket_types
   set description    = 'Late registration applies on 3 January 2027.',
       note           = 'Available 3 January',
       sales_start_at = '2027-01-03T00:00:00+03:00',
       sales_end_at   = '2027-01-04T00:00:00+03:00'
 where slug = 'late';

alter table public.bookings
  add column if not exists referrer_name text,
  add column if not exists referrer_phone text;

alter table public.bookings
  drop constraint if exists bookings_referrer_name_len,
  add constraint bookings_referrer_name_len check (
    referrer_name is null or char_length(btrim(referrer_name)) between 2 and 100
  ),
  drop constraint if exists bookings_referrer_phone_len,
  add constraint bookings_referrer_phone_len check (
    referrer_phone is null or char_length(btrim(referrer_phone)) between 7 and 25
  );

create index if not exists bookings_referrer_idx
  on public.bookings (lower(referrer_name), referrer_phone)
  where referrer_name is not null or referrer_phone is not null;
