-- ============================================================================
-- Default event settings and ticket categories (idempotent).
-- All times are Africa/Addis_Ababa (UTC+3): the event starts at 12:00 LT
-- (6:00 PM EAT) on Sunday, 3 January 2027 and ends at midnight as 4 Jan 2027 begins.
-- Registration windows are editable in Admin → Settings.
-- ============================================================================

insert into public.event_settings (
  id, event_name, organizer, venue, starts_at, ends_at, description,
  sales_enabled,
  cbe_account_number, cbe_instructions,
  telebirr_number, telebirr_instructions
) values (
  1,
  'New Year''s Eve Celebration',
  'Talent Bridge Ethiopia',
  'Ramada Hotel, Addis Ababa',
  '2027-01-03T18:00:00+03:00',
  '2027-01-04T00:00:00+03:00',
  'Join us at Ramada Hotel, Addis Ababa for a New Year''s Eve celebration of food, drinks and music by our DJ — from 6:00 PM until the clock strikes midnight.',
  true,
  '1000539578708',
  'Transfer the exact total for your reservation to the CBE account below, then upload your payment receipt and enter the transaction reference from your receipt.',
  '0996423456',
  'Scan the Telebirr QR code or send the exact total for your reservation to the Telebirr number below, then upload your payment receipt and enter the transaction reference from your receipt.'
)
on conflict (id) do nothing;

insert into public.ticket_types (
  slug, name, description, price_etb, note, sales_start_at, sales_end_at, is_active, sort_order
) values
  (
    'early', 'Early Registration', 'Includes food and drinks for one person.', 4500,
    'Food & drinks included', null, null, true, 1
  ),
  (
    'normal', 'Normal', 'Standard entry to the New Year''s Eve celebration.', 4500,
    null, null, null, true, 2
  ),
  (
    'late', 'Late Registration', 'Late registration applies on 3 January 2027.', 5000,
    'Available 3 January', '2027-01-03T00:00:00+03:00', '2027-01-04T00:00:00+03:00', true, 3
  ),
  (
    'vip', 'VIP', 'VIP access to the New Year''s Eve celebration.', 6000,
    'VIP access', null, null, true, 4
  )
on conflict (slug) do nothing;
