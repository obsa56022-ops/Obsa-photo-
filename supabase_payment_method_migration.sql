-- Run once in the SAME Supabase project used by config.js.
alter table public.bookings
  add column if not exists payment_method text;

alter table public.bookings
  drop constraint if exists bookings_payment_method_check;
alter table public.bookings
  add constraint bookings_payment_method_check
  check (payment_method is null or payment_method in ('Telebirr','CBE','Awash Bank'));
