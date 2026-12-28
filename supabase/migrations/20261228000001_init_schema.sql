-- ============================================================================
-- Ramada Hotel NYE 2026 — Ticket Reservation System
-- Schema, RLS policies, storage bucket and atomic operations.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
create type public.admin_role as enum ('owner', 'admin');
create type public.booking_status as enum ('pending_verification', 'confirmed', 'rejected', 'cancelled');
create type public.payment_method as enum ('cbe', 'telebirr');
create type public.payment_status as enum ('pending', 'approved', 'rejected');
create type public.ticket_status as enum ('valid', 'checked_in', 'void');
create type public.check_in_result as enum ('admitted', 'already_used', 'invalid', 'void');

-- ----------------------------------------------------------------------------
-- Helpers
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- Tables
-- ----------------------------------------------------------------------------
create table public.admin_users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  role public.admin_role not null default 'admin',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.ticket_types (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text not null default '',
  price_etb integer not null check (price_etb >= 0 and price_etb <= 1000000),
  note text,
  sales_start_at timestamptz,
  sales_end_at timestamptz,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ticket_types_sales_window check (
    sales_end_at is null or sales_start_at is null or sales_end_at > sales_start_at
  )
);

create table public.event_settings (
  id smallint primary key default 1 check (id = 1),
  event_name text not null,
  organizer text not null,
  venue text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  description text not null default '',
  sales_enabled boolean not null default true,
  poster_url text,
  logo_url text,
  telebirr_qr_url text,
  cbe_qr_url text,
  gallery_urls jsonb not null default '[]'::jsonb,
  cbe_account_name text not null default '',
  cbe_account_number text not null default '',
  cbe_instructions text not null default '',
  telebirr_account_name text not null default '',
  telebirr_number text not null default '',
  telebirr_instructions text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  constraint event_settings_time_order check (ends_at > starts_at)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  access_token_hash text not null unique,
  customer_name text not null check (char_length(btrim(customer_name)) between 2 and 100),
  customer_email text not null,
  customer_phone text not null,
  ticket_type_id uuid not null references public.ticket_types (id),
  ticket_type_name text not null,
  unit_price_etb integer not null check (unit_price_etb >= 0),
  quantity smallint not null check (quantity between 1 and 10),
  total_etb integer not null check (total_etb = unit_price_etb * quantity),
  status public.booking_status not null default 'pending_verification',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  method public.payment_method not null,
  amount_etb integer not null check (amount_etb > 0),
  transaction_reference text not null check (char_length(btrim(transaction_reference)) between 4 and 80),
  receipt_path text not null,
  receipt_mime text not null,
  status public.payment_status not null default 'pending',
  submitted_at timestamptz not null default now(),
  verified_by uuid references public.admin_users (id) on delete set null,
  verified_at timestamptz,
  admin_note text,
  constraint payments_verified_at_check check ((status = 'pending') = (verified_at is null))
);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  ticket_type_id uuid not null references public.ticket_types (id),
  ticket_type_name text not null,
  ticket_code text not null unique,
  qr_token text not null unique check (char_length(qr_token) >= 32),
  attendee_index smallint not null check (attendee_index between 1 and 10),
  status public.ticket_status not null default 'valid',
  issued_at timestamptz not null default now(),
  checked_in_at timestamptz,
  checked_in_by uuid references public.admin_users (id) on delete set null,
  voided_at timestamptz,
  unique (booking_id, attendee_index),
  constraint tickets_checkin_coherence check (
    (status = 'checked_in') = (checked_in_at is not null)
  )
);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid references public.tickets (id) on delete set null,
  ticket_code text,
  result public.check_in_result not null,
  scanned_by uuid references public.admin_users (id) on delete set null,
  scanned_at timestamptz not null default now(),
  note text
);

-- ----------------------------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------------------------
create index bookings_created_at_idx on public.bookings (created_at desc);
create index bookings_status_idx on public.bookings (status);
create index bookings_ticket_type_idx on public.bookings (ticket_type_id);
create index bookings_email_idx on public.bookings (lower(customer_email));

create index payments_booking_idx on public.payments (booking_id);
create index payments_status_idx on public.payments (status, submitted_at);
-- At most one pending payment per booking.
create unique index payments_one_pending_per_booking
  on public.payments (booking_id) where status = 'pending';
-- The same bank transaction cannot be claimed by two active payments.
create unique index payments_method_txn_unique
  on public.payments (method, lower(btrim(transaction_reference)))
  where status in ('pending', 'approved');

create index tickets_booking_idx on public.tickets (booking_id);
create index tickets_status_idx on public.tickets (status);
create index tickets_issued_at_idx on public.tickets (issued_at desc);

create index check_ins_scanned_at_idx on public.check_ins (scanned_at desc);
create index check_ins_ticket_idx on public.check_ins (ticket_id);

-- ----------------------------------------------------------------------------
-- Updated-at triggers
-- ----------------------------------------------------------------------------
create trigger ticket_types_set_updated_at
  before update on public.ticket_types
  for each row execute function public.set_updated_at();

create trigger event_settings_set_updated_at
  before update on public.event_settings
  for each row execute function public.set_updated_at();

create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Admin check (SECURITY DEFINER avoids recursive RLS on admin_users)
-- ----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users a
    where a.id = (select auth.uid())
      and a.is_active
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Row Level Security
-- Every table is locked down. Authenticated admins get read-only SELECT
-- policies (dashboard reads go through their Supabase session). All writes
-- happen on the server through the service-role key or the SECURITY DEFINER
-- functions below. The anon role has no direct table access at all.
-- ----------------------------------------------------------------------------
alter table public.admin_users enable row level security;
alter table public.ticket_types enable row level security;
alter table public.event_settings enable row level security;
alter table public.bookings enable row level security;
alter table public.payments enable row level security;
alter table public.tickets enable row level security;
alter table public.check_ins enable row level security;

create policy "Admins can view admin users"
  on public.admin_users for select to authenticated
  using (public.is_admin());

create policy "Admins can view ticket types"
  on public.ticket_types for select to authenticated
  using (public.is_admin());

create policy "Admins can view event settings"
  on public.event_settings for select to authenticated
  using (public.is_admin());

create policy "Admins can view bookings"
  on public.bookings for select to authenticated
  using (public.is_admin());

create policy "Admins can view payments"
  on public.payments for select to authenticated
  using (public.is_admin());

create policy "Admins can view tickets"
  on public.tickets for select to authenticated
  using (public.is_admin());

create policy "Admins can view check-ins"
  on public.check_ins for select to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Private receipt storage (Supabase Storage)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Admins can read receipt objects"
  on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.is_admin());

-- No INSERT/UPDATE/DELETE policies on storage.objects: only the server-side
-- service role (which bypasses RLS) can upload or remove receipts.

-- ----------------------------------------------------------------------------
-- approve_payment
-- Atomically: verifies the admin, locks payment + booking, rejects duplicate
-- or inconsistent approvals, marks the payment approved, confirms the booking
-- and issues one ticket per attendee. Any failure rolls everything back.
-- ----------------------------------------------------------------------------
create or replace function public.approve_payment(
  p_payment_id uuid,
  p_admin_id uuid,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_booking public.bookings%rowtype;
  v_code text;
  v_candidate text;
  v_token text;
  v_ticket public.tickets%rowtype;
  v_tickets jsonb := '[]'::jsonb;
  i integer;
  attempt integer;
begin
  if not exists (
    select 1 from public.admin_users where id = p_admin_id and is_active
  ) then
    raise exception 'ADMIN_NOT_AUTHORIZED';
  end if;

  select * into v_payment
  from public.payments
  where id = p_payment_id
  for update;
  if not found then
    raise exception 'PAYMENT_NOT_FOUND';
  end if;
  if v_payment.status = 'approved' then
    raise exception 'PAYMENT_ALREADY_APPROVED';
  end if;
  if v_payment.status = 'rejected' then
    raise exception 'PAYMENT_ALREADY_REJECTED';
  end if;

  select * into v_booking
  from public.bookings
  where id = v_payment.booking_id
  for update;
  if not found then
    raise exception 'BOOKING_NOT_FOUND';
  end if;
  if v_booking.status = 'confirmed' then
    raise exception 'BOOKING_ALREADY_CONFIRMED';
  end if;
  if v_booking.status = 'cancelled' then
    raise exception 'BOOKING_CANCELLED';
  end if;
  if v_booking.status <> 'pending_verification' then
    raise exception 'BOOKING_NOT_AWAITING_VERIFICATION';
  end if;
  if v_payment.amount_etb <> v_booking.total_etb then
    raise exception 'PAYMENT_AMOUNT_MISMATCH';
  end if;
  if exists (select 1 from public.tickets where booking_id = v_booking.id) then
    raise exception 'TICKETS_ALREADY_ISSUED';
  end if;

  update public.payments
     set status = 'approved',
         verified_by = p_admin_id,
         verified_at = now(),
         admin_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = v_payment.id;

  update public.bookings
     set status = 'confirmed'
   where id = v_booking.id;

  for i in 1..v_booking.quantity loop
    v_code := null;
    for attempt in 1..20 loop
      v_candidate := 'TKT-' ||
        upper(substr(encode(extensions.gen_random_bytes(3), 'hex'), 1, 5)) || '-' ||
        upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 5));
      if not exists (select 1 from public.tickets where ticket_code = v_candidate) then
        v_code := v_candidate;
        exit;
      end if;
    end loop;
    if v_code is null then
      raise exception 'TICKET_CODE_GENERATION_FAILED';
    end if;

    v_token := rtrim(
      translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'),
      '='
    );

    insert into public.tickets (
      booking_id, ticket_type_id, ticket_type_name, ticket_code, qr_token, attendee_index
    )
    values (
      v_booking.id, v_booking.ticket_type_id, v_booking.ticket_type_name, v_code, v_token, i
    )
    returning * into v_ticket;

    v_tickets := v_tickets || jsonb_build_object(
      'id', v_ticket.id,
      'ticketCode', v_ticket.ticket_code,
      'attendeeIndex', v_ticket.attendee_index
    );
  end loop;

  return jsonb_build_object(
    'paymentId', v_payment.id,
    'bookingId', v_booking.id,
    'bookingReference', v_booking.reference,
    'ticketsIssued', v_booking.quantity,
    'tickets', v_tickets
  );
exception
  when unique_violation then
    raise exception 'DUPLICATE_TRANSACTION_REFERENCE';
end;
$$;

-- ----------------------------------------------------------------------------
-- reject_payment
-- ----------------------------------------------------------------------------
create or replace function public.reject_payment(
  p_payment_id uuid,
  p_admin_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_booking public.bookings%rowtype;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not exists (
    select 1 from public.admin_users where id = p_admin_id and is_active
  ) then
    raise exception 'ADMIN_NOT_AUTHORIZED';
  end if;

  if char_length(v_reason) < 3 then
    raise exception 'REJECTION_REASON_REQUIRED';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'REJECTION_REASON_TOO_LONG';
  end if;

  select * into v_payment
  from public.payments
  where id = p_payment_id
  for update;
  if not found then
    raise exception 'PAYMENT_NOT_FOUND';
  end if;
  if v_payment.status = 'approved' then
    raise exception 'PAYMENT_ALREADY_APPROVED';
  end if;
  if v_payment.status = 'rejected' then
    raise exception 'PAYMENT_ALREADY_REJECTED';
  end if;

  select * into v_booking
  from public.bookings
  where id = v_payment.booking_id
  for update;
  if not found then
    raise exception 'BOOKING_NOT_FOUND';
  end if;
  if v_booking.status = 'confirmed' then
    raise exception 'BOOKING_ALREADY_CONFIRMED';
  end if;

  update public.payments
     set status = 'rejected',
         verified_by = p_admin_id,
         verified_at = now(),
         admin_note = v_reason
   where id = v_payment.id;

  update public.bookings
     set status = 'rejected'
   where id = v_booking.id;

  return jsonb_build_object(
    'paymentId', v_payment.id,
    'bookingId', v_booking.id,
    'bookingReference', v_booking.reference
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- check_in_ticket
-- Atomic single-statement claim: only one scanner can flip a ticket from
-- 'valid' to 'checked_in'. Every attempt is recorded in check_ins.
-- ----------------------------------------------------------------------------
create or replace function public.check_in_ticket(
  p_token text,
  p_admin_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.tickets%rowtype;
  v_booking public.bookings%rowtype;
  v_now timestamptz := now();
  v_result text;
  v_ticket_json jsonb;
begin
  if not exists (
    select 1 from public.admin_users where id = p_admin_id and is_active
  ) then
    raise exception 'ADMIN_NOT_AUTHORIZED';
  end if;

  if p_token is null or char_length(p_token) < 16 or char_length(p_token) > 256 then
    insert into public.check_ins (result, scanned_by, note)
    values ('invalid', p_admin_id, 'Malformed ticket code');
    return jsonb_build_object('result', 'invalid');
  end if;

  -- Atomic claim
  update public.tickets
     set status = 'checked_in',
         checked_in_at = v_now,
         checked_in_by = p_admin_id
   where qr_token = p_token
     and status = 'valid'
  returning * into v_ticket;

  if found then
    select * into v_booking from public.bookings where id = v_ticket.booking_id;
    insert into public.check_ins (ticket_id, ticket_code, result, scanned_by)
    values (v_ticket.id, v_ticket.ticket_code, 'admitted', p_admin_id);

    return jsonb_build_object(
      'result', 'admitted',
      'ticket', jsonb_build_object(
        'id', v_ticket.id,
        'ticketCode', v_ticket.ticket_code,
        'ticketType', v_ticket.ticket_type_name,
        'attendeeIndex', v_ticket.attendee_index,
        'status', v_ticket.status,
        'checkedInAt', v_ticket.checked_in_at
      ),
      'customer', jsonb_build_object(
        'name', v_booking.customer_name,
        'email', v_booking.customer_email,
        'phone', v_booking.customer_phone
      ),
      'bookingReference', v_booking.reference,
      'bookingQuantity', v_booking.quantity
    );
  end if;

  -- Not claimed: determine why (read-only, never re-claims).
  select * into v_ticket from public.tickets where qr_token = p_token;
  if not found then
    insert into public.check_ins (result, scanned_by, note)
    values ('invalid', p_admin_id, 'Unrecognised ticket code');
    return jsonb_build_object('result', 'invalid');
  end if;

  select * into v_booking from public.bookings where id = v_ticket.booking_id;

  if v_ticket.status = 'checked_in' then
    v_result := 'already_used';
  else
    v_result := 'void';
  end if;

  v_ticket_json := jsonb_build_object(
    'id', v_ticket.id,
    'ticketCode', v_ticket.ticket_code,
    'ticketType', v_ticket.ticket_type_name,
    'attendeeIndex', v_ticket.attendee_index,
    'status', v_ticket.status,
    'checkedInAt', v_ticket.checked_in_at
  );

  insert into public.check_ins (ticket_id, ticket_code, result, scanned_by, note)
  values (
    v_ticket.id,
    v_ticket.ticket_code,
    v_result::public.check_in_result,
    p_admin_id,
    case
      when v_result = 'already_used' then 'Ticket was already checked in'
      else 'Ticket has been voided'
    end
  );

  return jsonb_build_object(
    'result', v_result,
    'ticket', v_ticket_json,
    'customer', jsonb_build_object(
      'name', v_booking.customer_name,
      'email', v_booking.customer_email,
      'phone', v_booking.customer_phone
    ),
    'bookingReference', v_booking.reference,
    'bookingQuantity', v_booking.quantity
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Function privileges: only the server-side service role may call these.
-- ----------------------------------------------------------------------------
revoke all on function public.approve_payment(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.reject_payment(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.check_in_ticket(text, uuid) from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;

grant execute on function public.approve_payment(uuid, uuid, text) to service_role;
grant execute on function public.reject_payment(uuid, uuid, text) to service_role;
grant execute on function public.check_in_ticket(text, uuid) to service_role;

-- Explicit table privileges: browsers (anon/authenticated) only get what RLS
-- permits; service_role retains full access for trusted server operations.
revoke all on public.admin_users, public.ticket_types, public.event_settings,
  public.bookings, public.payments, public.tickets, public.check_ins from anon;
grant select on public.admin_users, public.ticket_types, public.event_settings,
  public.bookings, public.payments, public.tickets, public.check_ins to authenticated;
grant all on public.admin_users, public.ticket_types, public.event_settings,
  public.bookings, public.payments, public.tickets, public.check_ins to service_role;
