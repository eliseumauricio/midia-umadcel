-- ESBOÇO INICIAL: revisar e testar em ambiente Supabase de desenvolvimento antes de produção.
create extension if not exists pgcrypto;

create type public.member_status as enum ('pending','active','rejected','inactive');
create type public.app_role as enum ('principal_admin','department_admin','scheduler','member');

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text not null unique,
  status public.member_status not null default 'pending',
  department_id uuid references public.departments(id),
  role public.app_role not null default 'member',
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id),
  starts_at timestamptz not null,
  assigned_to uuid references public.profiles(id),
  published boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.swap_requests (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.shifts(id),
  requester_id uuid not null references public.profiles(id),
  target_member_id uuid not null references public.profiles(id),
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table public.swap_history (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.shifts(id),
  original_member_id uuid not null references public.profiles(id),
  new_member_id uuid not null references public.profiles(id),
  swap_request_id uuid not null references public.swap_requests(id),
  changed_at timestamptz not null default now()
);

create table public.availability (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id),
  unavailable_from timestamptz not null,
  unavailable_until timestamptz not null,
  created_at timestamptz not null default now(),
  check (unavailable_until >= unavailable_from)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id),
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- Criar o departamento inicial.
insert into public.departments(name) values ('Projeção') on conflict (name) do nothing;

-- As políticas RLS completas e a função transacional de aceite da troca serão adicionadas
-- após definir o primeiro administrador principal e testar os fluxos de autenticação.
