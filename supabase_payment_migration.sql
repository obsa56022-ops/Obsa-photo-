-- OBSA PHOTOGRAPHY: mandatory 200 ETB non-refundable booking fee
-- Run this AFTER the original supabase_schema.sql in the SAME Supabase project.

alter table public.bookings
  add column if not exists deposit_amount numeric(10,2) not null default 200,
  add column if not exists deposit_status text not null default 'pending',
  add column if not exists payment_proof_path text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname='bookings_deposit_status_check') then
    alter table public.bookings add constraint bookings_deposit_status_check
      check (deposit_status in ('pending','verified','rejected'));
  end if;
  if not exists (select 1 from pg_constraint where conname='bookings_deposit_amount_check') then
    alter table public.bookings add constraint bookings_deposit_amount_check
      check (deposit_amount = 200);
  end if;
end $$;

create index if not exists bookings_created_at_idx on public.bookings(created_at desc);

-- Replace the old public booking policy with one that requires the 200 ETB
-- amount, pending verification state, and an uploaded proof path.
drop policy if exists "public create bookings" on public.bookings;
create policy "public create bookings with 200 ETB proof"
on public.bookings for insert to anon, authenticated
with check (
  status='pending'
  and deposit_amount=200
  and deposit_status='pending'
  and payment_proof_path is not null
);

-- Private bucket: visitors may upload a proof, but only admins can view it.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('payment-proofs','payment-proofs',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false, file_size_limit=5242880,
  allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "public upload booking payment proof" on storage.objects;
create policy "public upload booking payment proof"
on storage.objects for insert to anon, authenticated
with check (bucket_id='payment-proofs' and (storage.foldername(name))[1]='pending');

drop policy if exists "admins view booking payment proof" on storage.objects;
create policy "admins view booking payment proof"
on storage.objects for select to authenticated
using (bucket_id='payment-proofs' and public.is_obsa_admin());

drop policy if exists "admins delete booking payment proof" on storage.objects;
create policy "admins delete booking payment proof"
on storage.objects for delete to authenticated
using (bucket_id='payment-proofs' and public.is_obsa_admin());
