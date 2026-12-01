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
