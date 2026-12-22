-- Vaihe 3: Järjestön Posti-koodipooli (ilman Posti APIa)

-- 1. Posti-koodipooli-taulu
create table if not exists public.posti_codes (
  id uuid primary key default gen_random_uuid(),
  org_id text not null references public.organizations(id) on delete cascade,
  code text not null,
  status text not null default 'available' check (status in ('available', 'assigned')),
  pledge_id text references public.pledges(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (org_id, code)
);

alter table public.posti_codes enable row level security;

grant select, insert, delete on public.posti_codes to authenticated;

create policy "Org members can view their posti codes"
  on public.posti_codes for select
  using (public.is_org_member(org_id));

create policy "Org members can insert their posti codes"
  on public.posti_codes for insert
  with check (public.is_org_member(org_id));

create policy "Org members can delete available posti codes"
  on public.posti_codes for delete
  using (public.is_org_member(org_id) and status = 'available');

-- 2. Päivitetty create_pledge: varaa koodi poolista atomisesti (tai käyttää sopimustunnusta)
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
  v_code_row public.posti_codes;
  v_posti_code text;
  v_pledge public.pledges;
begin
  if p_quantity <= 0 then
    raise exception 'Quantity must be positive';
  end if;

  if p_delivery_method = 'posti' then
    select * into v_code_row
    from public.posti_codes
    where org_id = p_org_id
      and status = 'available'
    order by created_at asc
    limit 1
    for update skip locked;

    if found then
      v_posti_code := v_code_row.code;
    else
      select posti_contract_id into v_posti_code
      from public.organizations
      where id = p_org_id;
    end if;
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

  if found and v_code_row.id is not null then
    update public.posti_codes
    set status = 'assigned',
        pledge_id = v_pledge.id
    where id = v_code_row.id;
  end if;

  update public.needs
  set quantity_promised = quantity_promised + p_quantity
  where id = p_need_id;

  return v_pledge;
end;
$$;

-- 3. Päivitetty cancel_pledge: vapauttaa myös varatun Posti-koodin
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

  update public.posti_codes
  set status = 'available',
      pledge_id = null
  where pledge_id = p_pledge_id;

  update public.needs
  set quantity_promised = greatest(0, quantity_promised - v_pledge.quantity)
  where id = v_pledge.need_id;
end;
$$;

-- 4. Päivitetty cancel_pledge_by_token: vapauttaa myös varatun Posti-koodin
create or replace function public.cancel_pledge_by_token(p_token uuid)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_pledge public.pledges;
  v_need_title text;
  v_org_name text;
begin
  select * into v_pledge
  from public.pledges
  where cancel_token = p_token;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  select title into v_need_title from public.needs where id = v_pledge.need_id;
  select name into v_org_name from public.organizations where id = v_pledge.org_id;

  if v_pledge.status = 'cancelled' then
    return jsonb_build_object(
      'ok', true,
      'already_cancelled', true,
      'need_title', v_need_title,
      'org_name', v_org_name,
      'quantity', v_pledge.quantity
    );
  end if;

  if v_pledge.status = 'delivered' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'already_delivered',
      'need_title', v_need_title,
      'org_name', v_org_name
    );
  end if;

  update public.pledges
  set status = 'cancelled'
  where id = v_pledge.id;

  update public.posti_codes
  set status = 'available',
      pledge_id = null
  where pledge_id = v_pledge.id;

  update public.needs
  set quantity_promised = greatest(0, quantity_promised - v_pledge.quantity)
  where id = v_pledge.need_id;

  return jsonb_build_object(
    'ok', true,
    'already_cancelled', false,
    'need_title', v_need_title,
    'org_name', v_org_name,
    'quantity', v_pledge.quantity
  );
end;
$$;
