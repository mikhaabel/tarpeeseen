-- Vaihe 2: Sähköposti-ilmoitukset ja peruutuslinkki (cancel_token)

-- 1. Lisätään cancel_token pledges-tauluun
alter table public.pledges
  add column if not exists cancel_token uuid not null default gen_random_uuid();

create unique index if not exists pledges_cancel_token_idx
  on public.pledges (cancel_token);

-- 2. Funktio lupauksen perumiseen peruutuslinkillä (ilman kirjautumista)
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
