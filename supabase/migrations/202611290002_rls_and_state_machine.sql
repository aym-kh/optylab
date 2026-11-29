create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles as p
  where p.id = (select auth.uid())
$$;

revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated;

alter table public.profiles enable row level security;
alter table public.opticians enable row level security;
alter table public.lens_catalog enable row level security;
alter table public.orders enable row level security;
alter table public.order_events enable row level security;

grant select on public.profiles, public.opticians, public.lens_catalog,
  public.orders, public.order_events to authenticated;
grant insert, update on public.orders to authenticated;
grant insert, update, delete on public.lens_catalog to authenticated;

create policy "Users can view their profile and team leads can view all profiles"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or (select public.current_user_role()) = 'team_lead'
  );

create policy "Authenticated users can view opticians"
  on public.opticians
  for select
  to authenticated
  using (true);

create policy "Authenticated users can view active lenses"
  on public.lens_catalog
  for select
  to authenticated
  using (
    is_active
    or (select public.current_user_role()) = 'team_lead'
  );

create policy "Team leads can add lenses"
  on public.lens_catalog
  for insert
  to authenticated
  with check ((select public.current_user_role()) = 'team_lead');

create policy "Team leads can update lenses"
  on public.lens_catalog
  for update
  to authenticated
  using ((select public.current_user_role()) = 'team_lead')
  with check ((select public.current_user_role()) = 'team_lead');

create policy "Team leads can delete lenses"
  on public.lens_catalog
  for delete
  to authenticated
  using ((select public.current_user_role()) = 'team_lead');

create policy "Users can view their orders and team leads can view all orders"
  on public.orders
  for select
  to authenticated
  using (
    created_by = (select auth.uid())
    or (select public.current_user_role()) = 'team_lead'
  );

create policy "Users can create their own draft orders"
  on public.orders
  for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and (select public.current_user_role()) in ('sales_agent', 'team_lead')
    and status = 'draft'
  );

create policy "Agents can edit their drafts and team leads can edit all orders"
  on public.orders
  for update
  to authenticated
  using (
    (select public.current_user_role()) = 'team_lead'
    or (
      created_by = (select auth.uid())
      and (select public.current_user_role()) = 'sales_agent'
      and status in ('draft', 'changes_requested')
    )
  )
  with check (
    (select public.current_user_role()) = 'team_lead'
    or (
      created_by = (select auth.uid())
      and (select public.current_user_role()) = 'sales_agent'
      and status in ('draft', 'changes_requested', 'submitted')
    )
  );

create policy "Users can view events for their orders and team leads can view all events"
  on public.order_events
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.orders as o
      where o.id = order_id
        and (
          o.created_by = (select auth.uid())
          or (select public.current_user_role()) = 'team_lead'
        )
    )
  );

create or replace function public.enforce_order_transition()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_max_discount numeric(5, 2);
  v_transition_allowed boolean := false;
begin
  v_role := public.current_user_role();

  if auth.uid() is not null and v_role is null then
    raise exception 'An order action requires an assigned profile';
  end if;

  v_max_discount := case
    when v_role = 'sales_agent' then 10
    else 30
  end;

  if new.discount_pct > v_max_discount then
    raise exception 'Discount exceeds the maximum allowed for this role';
  end if;

  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      if new.created_by is distinct from auth.uid() then
        raise exception 'An order must be created by the authenticated user';
      end if;
      if new.status <> 'draft' then
        raise exception 'New orders must start as drafts';
      end if;
    end if;
    return new;
  end if;

  if v_role = 'sales_agent'
    and (
      new.reviewed_by is distinct from old.reviewed_by
      or new.review_note is distinct from old.review_note
    )
  then
    raise exception 'Sales agents cannot modify review details';
  end if;

  if new.status is distinct from old.status then
    if v_role = 'sales_agent' then
      v_transition_allowed :=
        old.status in ('draft', 'changes_requested')
        and new.status = 'submitted';
    else
      v_transition_allowed := case old.status
        when 'draft' then new.status = 'submitted'
        when 'changes_requested' then new.status = 'submitted'
        when 'submitted' then new.status in ('approved', 'changes_requested')
        when 'approved' then new.status = 'in_production'
        when 'in_production' then new.status = 'dispatched'
        else false
      end;
    end if;

    if not v_transition_allowed then
      raise exception 'Order status transition from % to % is not allowed',
        old.status, new.status;
    end if;

    if new.status in ('approved', 'changes_requested')
      and v_role = 'team_lead'
    then
      new.reviewed_by := auth.uid();
    end if;
  end if;

  if new.status = 'changes_requested'
    and coalesce(trim(new.review_note), '') = ''
  then
    raise exception 'A review note is required when requesting changes';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger enforce_order_transition
  before insert or update on public.orders
  for each row
  execute function public.enforce_order_transition();

create or replace function public.record_order_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, actor_id, to_status)
    values (new.id, auth.uid(), new.status);
  elsif new.status is distinct from old.status then
    insert into public.order_events (
      order_id,
      actor_id,
      from_status,
      to_status,
      note
    )
    values (
      new.id,
      auth.uid(),
      old.status,
      new.status,
      case when new.status = 'changes_requested' then new.review_note end
    );
  end if;

  return new;
end;
$$;

create trigger record_order_event
  after insert or update on public.orders
  for each row
  execute function public.record_order_event();
