-- Demo accounts for development and evaluation environments only.
create extension if not exists pgcrypto with schema extensions;

with demo_users (email, full_name, role) as (
  values
    ('sarah.sales@optiflow.demo', 'Sarah Sales', 'sales_agent'),
    ('karim.sales@optiflow.demo', 'Karim Sales', 'sales_agent'),
    ('nadia.lead@optiflow.demo', 'Nadia Lead', 'team_lead')
)
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change,
  email_change_token_new,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
select
  '00000000-0000-0000-0000-000000000000'::uuid,
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  demo_users.email,
  extensions.crypt('DemoPass123!', extensions.gen_salt('bf')),
  now(),
  '',
  '',
  '',
  '',
  jsonb_build_object(
    'provider', 'email',
    'providers', jsonb_build_array('email')
  ),
  jsonb_build_object('full_name', demo_users.full_name),
  now(),
  now()
from demo_users
on conflict do nothing;

update auth.users
set
  confirmation_token = coalesce(confirmation_token, ''),
  recovery_token = coalesce(recovery_token, ''),
  email_change = coalesce(email_change, ''),
  email_change_token_new = coalesce(email_change_token_new, '')
where email in (
  'sarah.sales@optiflow.demo',
  'karim.sales@optiflow.demo',
  'nadia.lead@optiflow.demo'
)
and (
  confirmation_token is null
  or recovery_token is null
  or email_change is null
  or email_change_token_new is null
);

insert into auth.identities (
  provider_id,
  user_id,
  identity_data,
  provider,
  created_at,
  updated_at
)
select
  users.id::text,
  users.id,
  jsonb_build_object(
    'sub', users.id::text,
    'email', users.email,
    'email_verified', true,
    'phone_verified', false
  ),
  'email',
  now(),
  now()
from auth.users as users
where users.email in (
  'sarah.sales@optiflow.demo',
  'karim.sales@optiflow.demo',
  'nadia.lead@optiflow.demo'
)
on conflict do nothing;

with demo_users (email, full_name, role) as (
  values
    ('sarah.sales@optiflow.demo', 'Sarah Sales', 'sales_agent'),
    ('karim.sales@optiflow.demo', 'Karim Sales', 'sales_agent'),
    ('nadia.lead@optiflow.demo', 'Nadia Lead', 'team_lead')
)
insert into public.profiles (id, full_name, email, role)
select users.id, demo_users.full_name, users.email, demo_users.role
from demo_users
join auth.users as users on users.email = demo_users.email
on conflict (id) do update
set
  full_name = excluded.full_name,
  email = excluded.email,
  role = excluded.role;

insert into public.opticians (account_code, name, city, tier, email)
values
  ('OPT-SFX-01', 'Optique El Medina', 'Sfax', 'gold', 'contact@elmedina.demo'),
  ('OPT-SFX-02', 'Vision du Sud', 'Sfax', 'silver', 'contact@visiondusud.demo'),
  ('OPT-TUN-01', 'Optique Carthage', 'Tunis', 'gold', 'contact@carthage.demo'),
  ('OPT-TUN-02', 'Vision Centrale', 'Tunis', 'standard', 'contact@visioncentrale.demo'),
  ('OPT-SOU-01', 'Optique du Sahel', 'Sousse', 'silver', 'contact@sahel.demo'),
  ('OPT-SOU-02', 'Les Lunettes de Sousse', 'Sousse', 'standard', 'contact@lunettes-sousse.demo')
on conflict (account_code) do update
set
  name = excluded.name,
  city = excluded.city,
  tier = excluded.tier,
  email = excluded.email;

insert into public.lens_catalog (
  sku,
  name,
  design_type,
  refractive_index,
  base_price_tnd,
  lead_time_hours,
  is_active
)
values
  ('AERO-SV-150', 'AeroPro Single Vision', 'single_vision', '1.50', 75.000, 24, true),
  ('AERO-SV-160', 'AeroPro Single Vision Plus', 'single_vision', '1.60', 95.000, 36, true),
  ('AERO-SV-167', 'AeroPro Thin Single Vision', 'single_vision', '1.67', 145.000, 48, true),
  ('AERO-SV-174', 'AeroPro Ultra Thin', 'single_vision', '1.74', 195.000, 72, true),
  ('ROD-PROG-160', 'Rodenstock FreeForm', 'progressive', '1.60', 320.000, 72, true),
  ('ROD-PROG-167', 'Rodenstock FreeForm Thin', 'progressive', '1.67', 390.000, 96, true),
  ('DIGI-BLUE-160', 'Digital BlueCut', 'single_vision', '1.60', 145.000, 48, true),
  ('MYO-KIDS-160', 'MyopiaControl Kids', 'myopia_control', '1.60', 260.000, 96, true)
on conflict (sku) do update
set
  name = excluded.name,
  design_type = excluded.design_type,
  refractive_index = excluded.refractive_index,
  base_price_tnd = excluded.base_price_tnd,
  lead_time_hours = excluded.lead_time_hours,
  is_active = excluded.is_active;
