-- OBSA PICTURE database setup. Run this in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('admin','customer')),
  created_at timestamptz not null default now()
);
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon text default '📷',
  description text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image_url text not null,
  storage_path text,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text not null,
  email text,
  service text not null,
  event_date date,
  location text,
  message text,
  status text not null default 'pending' check (status in ('pending','confirmed','completed','cancelled')),
  created_at timestamptz not null default now()
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text,
  message text not null,
  created_at timestamptz not null default now()
);

create or replace function public.is_obsa_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;

alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.gallery enable row level security;
alter table public.bookings enable row level security;
alter table public.messages enable row level security;

-- Profiles: users can read their own profile; admins can manage profiles.
create policy "profile self read" on public.profiles for select to authenticated using (id=auth.uid() or public.is_obsa_admin());
create policy "admins manage profiles" on public.profiles for all to authenticated using (public.is_obsa_admin()) with check (public.is_obsa_admin());

-- Public can read active services and published gallery; admins have full CRUD.
create policy "public read active services" on public.services for select to anon, authenticated using (is_active or public.is_obsa_admin());
create policy "admins manage services" on public.services for all to authenticated using (public.is_obsa_admin()) with check (public.is_obsa_admin());
create policy "public read published gallery" on public.gallery for select to anon, authenticated using (is_published or public.is_obsa_admin());
create policy "admins manage gallery" on public.gallery for all to authenticated using (public.is_obsa_admin()) with check (public.is_obsa_admin());

-- Visitors can submit booking requests/messages. Only admins can read/update/delete them.
create policy "public create bookings" on public.bookings for insert to anon, authenticated with check (status='pending');
create policy "admins manage bookings" on public.bookings for all to authenticated using (public.is_obsa_admin()) with check (public.is_obsa_admin());
create policy "public create messages" on public.messages for insert to anon, authenticated with check (true);
create policy "admins manage messages" on public.messages for all to authenticated using (public.is_obsa_admin()) with check (public.is_obsa_admin());

-- Storage bucket for gallery images.
insert into storage.buckets (id,name,public) values ('gallery','gallery',true) on conflict (id) do nothing;
create policy "public view gallery images" on storage.objects for select to anon, authenticated using (bucket_id='gallery');
create policy "admins upload gallery images" on storage.objects for insert to authenticated with check (bucket_id='gallery' and public.is_obsa_admin());
create policy "admins update gallery images" on storage.objects for update to authenticated using (bucket_id='gallery' and public.is_obsa_admin()) with check (bucket_id='gallery' and public.is_obsa_admin());
create policy "admins delete gallery images" on storage.objects for delete to authenticated using (bucket_id='gallery' and public.is_obsa_admin());

-- Seed the service cards shown on the home page.
insert into public.services(name,icon,sort_order) values
('Wedding Photography','💍',1),('Graduation Photography','🎓',2),
('Portrait Photography','🧑‍🤝‍🧑',3),('Studio Photography','📸',4),
('Event Photography','🎉',5),('Videography','🎥',6),
('Drone Photography','🚁',7),('Photo Printing & Framing','🖼️',8)
on conflict do nothing;

-- IMPORTANT: after creating your first admin user in Supabase Authentication > Users,
-- copy that user's UUID and run this command, replacing THE_AUTH_USER_UUID:
-- insert into public.profiles(id,role) values ('THE_AUTH_USER_UUID','admin')
-- on conflict (id) do update set role='admin';
