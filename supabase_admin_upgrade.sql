-- Run once in Supabase SQL Editor for OBSA project A.
create table if not exists public.packages (
 id uuid primary key default gen_random_uuid(),
 name text not null unique,
 photo_count integer not null default 0,
 video_count integer not null default 0,
 price_etb numeric(12,2) not null default 0,
 is_active boolean not null default true,
 sort_order integer not null default 0,
 created_at timestamptz not null default now()
);
create table if not exists public.expenses (
 id uuid primary key default gen_random_uuid(),
 description text not null,
 amount_etb numeric(12,2) not null check(amount_etb >= 0),
 expense_date date not null default current_date,
 created_at timestamptz not null default now()
);
create table if not exists public.website_settings (
 setting_key text primary key,
 setting_value text not null default '',
 updated_at timestamptz not null default now()
);
alter table public.packages enable row level security;
alter table public.expenses enable row level security;
alter table public.website_settings enable row level security;
drop policy if exists "public read active packages" on public.packages;
create policy "public read active packages" on public.packages for select to anon,authenticated using(is_active or public.is_obsa_admin());
drop policy if exists "admins manage packages" on public.packages;
create policy "admins manage packages" on public.packages for all to authenticated using(public.is_obsa_admin()) with check(public.is_obsa_admin());
drop policy if exists "admins manage expenses" on public.expenses;
create policy "admins manage expenses" on public.expenses for all to authenticated using(public.is_obsa_admin()) with check(public.is_obsa_admin());
drop policy if exists "admins manage website settings" on public.website_settings;
create policy "admins manage website settings" on public.website_settings for all to authenticated using(public.is_obsa_admin()) with check(public.is_obsa_admin());
insert into public.packages(name,photo_count,video_count,price_etb,sort_order,is_active) values
 ('Basic',100,1,7000,1,true),('Standard',200,4,15000,2,true),('Premium',400,10,25000,3,true)
on conflict(name) do update set photo_count=excluded.photo_count,video_count=excluded.video_count,price_etb=excluded.price_etb,sort_order=excluded.sort_order,is_active=true;
-- Add package selection to existing booking records if not already present.
alter table public.bookings add column if not exists package_name text;
