-- Tarpeeseen (Espoo) – Supabase PostgreSQL Schema & RLS

create extension if not exists "pgcrypto";

-- 1. Organizations
create table if not exists public.organizations (
  id text primary key,
  name text not null,
  y_tunnus text not null,
  district text not null,
  address text not null,
  postal_code text not null,
  municipality text not null default 'Espoo',
  lat double precision not null,
  lng double precision not null,
  opening_hours text not null,
  contact_email text not null,
  description text not null,
  posti_contract_id text not null,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. Organization members (links Supabase Auth users to organizations)
create table if not exists public.org_members (
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id text not null references public.organizations(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (user_id, org_id)
);

-- 3. Needs
create table if not exists public.needs (
  id text primary key default ('need-' || substr(gen_random_uuid()::text, 1, 8)),
  org_id text not null references public.organizations(id) on delete cascade,
  title text not null,
  description text not null,
  category text not null check (category in ('Vaatteet', 'Lastentarvikkeet', 'Ruoka', 'Hygienia', 'Kodin tarvikkeet')),
  quantity_needed integer not null check (quantity_needed > 0),
  quantity_promised integer not null default 0 check (quantity_promised >= 0),
  urgency text not null default 'normal' check (urgency in ('normal', 'urgent')),
  created_at timestamptz not null default now()
);

-- 4. Pledges
create table if not exists public.pledges (
  id text primary key default ('pledge-' || substr(gen_random_uuid()::text, 1, 8)),
  need_id text not null references public.needs(id) on delete cascade,
  org_id text not null references public.organizations(id) on delete cascade,
  donor_name text not null,
  donor_email text not null,
  quantity integer not null check (quantity > 0),
  delivery_method text not null check (delivery_method in ('posti', 'dropoff')),
  posti_code text,
  delivery_note text,
  status text not null default 'promised' check (status in ('promised', 'delivered', 'cancelled')),
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.organizations enable row level security;
alter table public.org_members enable row level security;
alter table public.needs enable row level security;
alter table public.pledges enable row level security;

-- Grant table privileges to Supabase roles (RLS controls row access)
grant select on public.organizations to anon, authenticated;
grant update on public.organizations to authenticated;
grant select on public.org_members to authenticated;
grant select on public.needs to anon, authenticated;
grant insert, update, delete on public.needs to authenticated;
grant select, update on public.pledges to authenticated;

-- Helper function: check if current user belongs to org_id
create or replace function public.is_org_member(target_org_id text)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.org_members
    where user_id = auth.uid()
      and org_id = target_org_id
  );
$$;

-- RLS: organizations (public read, members can update)
create policy "Organizations are publicly readable"
  on public.organizations for select
  using (true);

create policy "Org members can update their organization"
  on public.organizations for update
  using (public.is_org_member(id));

-- RLS: org_members (users can read their own memberships)
create policy "Users can view their own org memberships"
  on public.org_members for select
  using (auth.uid() = user_id);

-- RLS: needs (public read, org members can insert/update/delete)
create policy "Needs are publicly readable"
  on public.needs for select
  using (true);

create policy "Org members can insert needs"
  on public.needs for insert
  with check (public.is_org_member(org_id));

create policy "Org members can update needs"
  on public.needs for update
  using (public.is_org_member(org_id));

create policy "Org members can delete needs"
  on public.needs for delete
  using (public.is_org_member(org_id));

-- RLS: pledges (only org members can read/update; creation goes through RPC or public insert)
create policy "Org members can view their pledges"
  on public.pledges for select
  using (public.is_org_member(org_id));

create policy "Org members can update their pledges"
  on public.pledges for update
  using (public.is_org_member(org_id));

-- Atomic RPC: create_pledge (allows donors to create a pledge & increment quantity_promised safely)
create or replace function public.create_pledge(
  p_need_id text,
  p_org_id text,
  p_donor_name text,
  p_donor_email text,
  p_quantity integer,
  p_delivery_method text,
  p_delivery_note text default null
)
returns public.pledges
language plpgsql
security definer
as $$
declare
  v_posti_code text;
  v_pledge public.pledges;
begin
  if p_quantity <= 0 then
    raise exception 'Quantity must be positive';
  end if;

  if p_delivery_method = 'posti' then
    v_posti_code := 'HP-' || lpad((floor(random() * 9000 + 1000))::int::text, 4, '0')
                    || '-' || lpad((floor(random() * 9000 + 1000))::int::text, 4, '0');
  else
    v_posti_code := null;
  end if;

  insert into public.pledges (
    need_id, org_id, donor_name, donor_email, quantity,
    delivery_method, posti_code, delivery_note, status
  )
  values (
    p_need_id, p_org_id, trim(p_donor_name), trim(p_donor_email), p_quantity,
    p_delivery_method, v_posti_code, nullif(trim(coalesce(p_delivery_note, '')), ''), 'promised'
  )
  returning * into v_pledge;

  update public.needs
  set quantity_promised = quantity_promised + p_quantity
  where id = p_need_id;

  return v_pledge;
end;
$$;

-- Atomic RPC: cancel_pledge (org member cancels a pledge and decrements quantity_promised)
create or replace function public.cancel_pledge(p_pledge_id text)
returns void
language plpgsql
security definer
as $$
declare
  v_pledge public.pledges;
begin
  select * into v_pledge from public.pledges where id = p_pledge_id;
  if not found then
    raise exception 'Pledge not found';
  end if;

  if not public.is_org_member(v_pledge.org_id) then
    raise exception 'Not authorized';
  end if;

  if v_pledge.status = 'cancelled' then
    return;
  end if;

  update public.pledges
  set status = 'cancelled'
  where id = p_pledge_id;

  update public.needs
  set quantity_promised = greatest(0, quantity_promised - v_pledge.quantity)
  where id = v_pledge.need_id;
end;
$$;
