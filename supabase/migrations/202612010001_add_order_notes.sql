create table public.order_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null default auth.uid(),
  author_name text not null,
  note text not null check (length(btrim(note)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index order_notes_order_id_created_at_idx
  on public.order_notes (order_id, created_at desc);

alter table public.order_notes enable row level security;

grant select, insert on public.order_notes to authenticated;

create policy "Users can view notes on their orders and team leads can view all notes"
  on public.order_notes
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

create policy "Team leads can add notes to orders"
  on public.order_notes
  for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and (select public.current_user_role()) = 'team_lead'
    and exists (
      select 1
      from public.orders as o
      where o.id = order_id
    )
  );

create or replace function public.set_order_note_author_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.author_id is null then
    new.author_name := 'Système';
  else
    select p.full_name
    into new.author_name
    from public.profiles as p
    where p.id = new.author_id;

    if new.author_name is null then
      raise exception 'An order note requires a valid author profile';
    end if;
  end if;

  return new;
end;
$$;

create trigger set_order_note_author_name
  before insert on public.order_notes
  for each row
  execute function public.set_order_note_author_name();

insert into public.order_notes (
  order_id,
  author_id,
  author_name,
  note,
  created_at
)
select
  e.order_id,
  e.actor_id,
  coalesce(p.full_name, 'Système'),
  e.note,
  e.created_at
from public.order_events as e
left join public.profiles as p on p.id = e.actor_id
where e.to_status = 'changes_requested'
  and nullif(btrim(e.note), '') is not null;

create or replace function public.record_order_review_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'changes_requested'
    and new.status is distinct from old.status
    and nullif(btrim(new.review_note), '') is not null
  then
    insert into public.order_notes (order_id, author_id, author_name, note)
    values (new.id, auth.uid(), '', btrim(new.review_note));
  end if;

  return new;
end;
$$;

create trigger record_order_review_note
  after update of status on public.orders
  for each row
  execute function public.record_order_review_note();
