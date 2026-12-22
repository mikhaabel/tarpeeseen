-- Vaihe 4: Luottamus, automaatio ja monipaikkakuntaisuus

-- 1. Superadmins-taulu ja apufunktio
create table if not exists public.superadmins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.superadmins enable row level security;

grant select on public.superadmins to authenticated;

create policy "Users can view their own superadmin status"
  on public.superadmins for select
  using (auth.uid() = user_id);

create or replace function public.is_superadmin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.superadmins
    where user_id = auth.uid()
  );
$$;

-- 2. Järjestöjen hyväksyntätilat ja monipaikkakuntaindeksi
alter table public.organizations
  add column if not exists status text not null default 'verified'
    check (status in ('pending', 'verified', 'rejected', 'suspended')),
  add column if not exists reviewed_at timestamptz,
  add column if not exists rejection_reason text;

update public.organizations
set status = case when verified then 'verified' else 'pending' end
where status is distinct from (case when verified then 'verified' else 'pending' end);

create index if not exists organizations_municipality_idx
  on public.organizations (municipality);

-- Päivitetään organizations- ja needs-RLS-politiikat:
-- Julkisesti näkyvät vain varmennetut (verified = true) järjestöt;
-- jäsenet ja superadminit näkevät omansa / kaikki.
drop policy if exists "Organizations are publicly readable" on public.organizations;
create policy "Verified organizations are publicly readable"
  on public.organizations for select
  using (verified = true or public.is_org_member(id) or public.is_superadmin());

create policy "Superadmins can insert organizations"
  on public.organizations for insert
  with check (public.is_superadmin());

drop policy if exists "Org members can update their organization" on public.organizations;
create policy "Org members or superadmins can update organizations"
  on public.organizations for update
  using (public.is_org_member(id) or public.is_superadmin());

drop policy if exists "Needs are publicly readable" on public.needs;
create policy "Needs of verified organizations are publicly readable"
  on public.needs for select
  using (
    exists (
      select 1
      from public.organizations o
      where o.id = needs.org_id
        and (o.verified = true or public.is_org_member(o.id) or public.is_superadmin())
    )
  );

-- 3. Järjestöhakemukset (käytössä vaiheessa 4B: /liity ja /admin)
create table if not exists public.organization_applications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  y_tunnus text not null,
  municipality text not null,
  district text not null,
  address text not null,
  postal_code text not null,
  lat double precision,
  lng double precision,
  opening_hours text not null,
  contact_email text not null,
  applicant_email text not null,
  description text not null,
  posti_contract_id text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_org_id text references public.organizations(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.organization_applications enable row level security;

grant select, insert, update on public.organization_applications to authenticated;
grant insert on public.organization_applications to anon;

create policy "Anyone can submit an organization application"
  on public.organization_applications for insert
  with check (status = 'pending');

create policy "Superadmins can view organization applications"
  on public.organization_applications for select
  using (public.is_superadmin());

create policy "Superadmins can update organization applications"
  on public.organization_applications for update
  using (public.is_superadmin());

-- Atominen RPC: hyväksy järjestöhakemus (vain superadmin)
create or replace function public.approve_organization_application(
  p_application_id uuid,
  p_lat double precision default 60.1699,
  p_lng double precision default 24.9384
)
returns public.organizations
language plpgsql
security definer
as $$
declare
  v_app public.organization_applications;
  v_org_id text;
  v_org public.organizations;
begin
  if not public.is_superadmin() then
    raise exception 'Not authorized';
  end if;

  select * into v_app
  from public.organization_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Application not found';
  end if;

  if v_app.status <> 'pending' then
    raise exception 'Application already reviewed';
  end if;

  v_org_id := 'org-' || substr(gen_random_uuid()::text, 1, 8);

  insert into public.organizations (
    id, name, y_tunnus, district, address, postal_code, municipality,
    lat, lng, opening_hours, contact_email, description,
    posti_contract_id, verified, status, reviewed_at
  )
  values (
    v_org_id, v_app.name, v_app.y_tunnus, v_app.district, v_app.address,
    v_app.postal_code, v_app.municipality,
    coalesce(v_app.lat, p_lat), coalesce(v_app.lng, p_lng),
    v_app.opening_hours, v_app.contact_email, v_app.description,
    coalesce(nullif(trim(v_app.posti_contract_id), ''), ''),
    true, 'verified', now()
  )
  returning * into v_org;

  update public.organization_applications
  set status = 'approved',
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      created_org_id = v_org_id
  where id = p_application_id;

  return v_org;
end;
$$;

-- 4. Lupausten muistutus- ja vanhenemiskentät (käytössä vaiheessa 4C)
alter table public.pledges
  add column if not exists reminder_sent_at timestamptz,
  add column if not exists expires_at timestamptz,
  add column if not exists auto_expired_at timestamptz;

update public.pledges
set expires_at = created_at + interval '10 days'
where expires_at is null and status = 'promised';

create index if not exists pledges_status_created_at_idx
  on public.pledges (status, created_at);

-- Atominen RPC: vapauta erääntyneet lupaukset ja palauta Posti-koodit kiertoon
create or replace function public.expire_overdue_pledges(p_days integer default 10)
returns table (
  pledge_id text,
  need_id text,
  org_id text,
  donor_name text,
  donor_email text,
  quantity integer,
  need_title text,
  org_name text,
  org_contact_email text
)
language plpgsql
security definer
as $$
declare
  v_pledge record;
  v_cutoff timestamptz := now() - make_interval(days => p_days);
begin
  for v_pledge in
    select p.*
    from public.pledges p
    where p.status = 'promised'
      and p.created_at <= v_cutoff
    for update skip locked
  loop
    update public.pledges
    set status = 'cancelled',
        auto_expired_at = now()
    where id = v_pledge.id;

    update public.posti_codes
    set status = 'available',
        pledge_id = null
    where public.posti_codes.pledge_id = v_pledge.id;

    update public.needs
    set quantity_promised = greatest(0, quantity_promised - v_pledge.quantity)
    where id = v_pledge.need_id;

    select n.title into need_title
    from public.needs n
    where n.id = v_pledge.need_id;

    select o.name, o.contact_email into org_name, org_contact_email
    from public.organizations o
    where o.id = v_pledge.org_id;

    pledge_id := v_pledge.id;
    need_id := v_pledge.need_id;
    org_id := v_pledge.org_id;
    donor_name := v_pledge.donor_name;
    donor_email := v_pledge.donor_email;
    quantity := v_pledge.quantity;

    return next;
  end loop;
end;
$$;

-- Rajoitetaan expire_overdue_pledges vain service_role-käyttöön
revoke execute on function public.expire_overdue_pledges(integer) from public, anon, authenticated;
grant execute on function public.expire_overdue_pledges(integer) to service_role;
