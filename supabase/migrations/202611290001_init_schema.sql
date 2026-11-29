create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null check (role in ('sales_agent', 'team_lead')),
  territory text,
  created_at timestamptz not null default now()
);

create table public.opticians (
  id uuid primary key default gen_random_uuid(),
  account_code text not null unique,
  name text not null,
  city text not null,
  tier text not null check (tier in ('standard', 'silver', 'gold')),
  email text not null
);

create table public.lens_catalog (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  design_type text not null check (
    design_type in ('single_vision', 'progressive', 'bifocal', 'myopia_control')
  ),
  refractive_index text not null check (
    refractive_index in ('1.50', '1.60', '1.67', '1.74')
  ),
  base_price_tnd numeric(10, 3) not null check (base_price_tnd >= 0),
  lead_time_hours integer not null check (lead_time_hours > 0),
  is_active boolean not null default true
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  optician_id uuid not null references public.opticians (id),
  created_by uuid not null references public.profiles (id),
  reviewed_by uuid references public.profiles (id),
  prescription jsonb not null check (
    jsonb_typeof(prescription) = 'object'
    and jsonb_typeof(prescription -> 'od') = 'object'
    and (prescription -> 'od') ?& array['sph', 'cyl', 'axis', 'add', 'pd']
    and jsonb_typeof(prescription -> 'os') = 'object'
    and (prescription -> 'os') ?& array['sph', 'cyl', 'axis', 'add', 'pd']
  ),
  lens_id uuid not null references public.lens_catalog (id),
  coatings text[] not null default '{}',
  frame_type text not null check (
    frame_type in ('full_rim', 'semi_rimless', 'rimless')
  ),
  discount_pct numeric(5, 2) not null default 0 check (
    discount_pct between 0 and 30
  ),
  subtotal_tnd numeric(10, 3) not null check (subtotal_tnd >= 0),
  total_tnd numeric(10, 3) not null check (
    total_tnd >= 0 and total_tnd <= subtotal_tnd
  ),
  status text not null default 'draft' check (
    status in (
      'draft',
      'submitted',
      'changes_requested',
      'approved',
      'in_production',
      'dispatched'
    )
  ),
  review_note text,
  lab_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  actor_id uuid references public.profiles (id),
  from_status text,
  to_status text not null check (
    to_status in (
      'draft',
      'submitted',
      'changes_requested',
      'approved',
      'in_production',
      'dispatched'
    )
  ),
  note text,
  created_at timestamptz not null default now()
);

create index orders_created_by_status_idx
  on public.orders (created_by, status);

create index orders_optician_id_idx
  on public.orders (optician_id);

create index order_events_order_id_created_at_idx
  on public.order_events (order_id, created_at);
