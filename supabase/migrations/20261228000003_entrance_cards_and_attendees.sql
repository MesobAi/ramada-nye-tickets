-- ============================================================================
-- Entrance cards: Postgres sequence for reservation numbers (1, 2, 3...),
-- per-attendee names on bookings and tickets, and updated approve_payment /
-- check_in_ticket RPCs.
-- ============================================================================

create sequence if not exists public.ticket_reservation_number_seq
  as bigint
  start with 1
  increment by 1
  no maxvalue
  cache 1;

alter table public.bookings
  add column if not exists attendee_names jsonb not null default '[]'::jsonb;

alter table public.tickets
  add column if not exists reservation_number bigint unique,
  add column if not exists attendee_name text;

-- Backfill any existing tickets that lack a reservation_number so every
-- issued card has a unique sequential number.
do $$
declare
  r record;
begin
  for r in
    select id
    from public.tickets
    where reservation_number is null
    order by issued_at asc, attendee_index asc, id asc
  loop
    update public.tickets
       set reservation_number = nextval('public.ticket_reservation_number_seq')
     where id = r.id;
  end loop;
end;
$$;

grant usage, select on sequence public.ticket_reservation_number_seq to service_role;

-- ----------------------------------------------------------------------------
-- approve_payment
-- Single transaction: locks payment + booking, rejects duplicate approvals,
-- marks payment approved, confirms booking, and issues one entrance card per
-- attendee with a unique Postgres sequence reservation_number and a long
-- random qr_token (never the reservation number).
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
  v_res_num bigint;
  v_attendee_name text;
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

    v_res_num := nextval('public.ticket_reservation_number_seq');
    v_attendee_name := coalesce(
      nullif(btrim(v_booking.attendee_names ->> (i - 1)), ''),
      v_booking.customer_name
    );

    v_token := rtrim(
      translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'),
      '='
    );

    insert into public.tickets (
      booking_id,
      ticket_type_id,
      ticket_type_name,
      ticket_code,
      qr_token,
      attendee_index,
      reservation_number,
      attendee_name
    )
    values (
      v_booking.id,
      v_booking.ticket_type_id,
      v_booking.ticket_type_name,
      v_code,
      v_token,
      i,
      v_res_num,
      v_attendee_name
    )
    returning * into v_ticket;

    v_tickets := v_tickets || jsonb_build_object(
      'id', v_ticket.id,
      'ticketCode', v_ticket.ticket_code,
      'reservationNumber', v_ticket.reservation_number,
      'attendeeName', v_ticket.attendee_name,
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
-- check_in_ticket
-- Includes reservationNumber and attendeeName in the response.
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
        'reservationNumber', v_ticket.reservation_number,
        'attendeeName', coalesce(v_ticket.attendee_name, v_booking.customer_name),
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
    'reservationNumber', v_ticket.reservation_number,
    'attendeeName', coalesce(v_ticket.attendee_name, v_booking.customer_name),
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
