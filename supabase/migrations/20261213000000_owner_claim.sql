-- 로그인 없이 만든 선물을 구글 계정으로 옮기기(구글로 저장하기)
--
-- 흐름
-- 1. 익명 세션의 서버 요청이 create_owner_claim으로 1회용 이전 토큰(해시만 저장)을 만든다. 원문은 httpOnly 쿠키로만 둔다.
-- 2. 구글 로그인 콜백에서 서버가 claim_anonymous_gifts로 토큰을 소비하고, 익명 사용자의 유효한 선물을 구글 계정으로 옮긴다.
-- 3. 옮긴 선물의 보관 기간은 구글 기준(초안은 마지막 수정 후 30일, 공개본은 최초 발행 후 30일)으로 늘린다. 줄이지는 않는다.
--    링크(share_token)와 공개본은 그대로 둔다.
-- auth.users의 익명 여부를 다시 확인하려고 두 함수는 security definer로 만들고, service_role만 실행할 수 있게 한다.

create table public.owner_claims (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  anon_owner uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null
);
create index owner_claims_owner_idx on public.owner_claims (anon_owner);

alter table public.owner_claims enable row level security;
revoke all on public.owner_claims from public, anon, authenticated;
grant all on public.owner_claims to service_role;

-- 익명 사용자의 이전 토큰을 만든다. 유효 시간 1시간(구글 로그인 중 머뭇거려도 옮길 수 있게), 사용자당 1개(새로 만들면 이전 것은 지운다).
create function public.create_owner_claim(p_anon_owner uuid, p_token_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_anon_owner is null then
    raise exception 'unauthenticated' using errcode = 'O4401';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_anon_owner and u.is_anonymous) then
    raise exception 'not_anonymous' using errcode = 'O4422';
  end if;

  delete from public.owner_claims c where c.expires_at <= now() or c.anon_owner = p_anon_owner;
  insert into public.owner_claims (token_hash, anon_owner, expires_at)
  values (p_token_hash, p_anon_owner, now() + interval '1 hour');
end;
$$;

-- 토큰을 소비하고 선물을 새 소유자(구글 계정)에게 옮긴다. 옮긴 선물 수를 돌려준다.
-- 토큰이 없거나 만료됐으면 O4404, 새 소유자가 익명이면 O4422.
create function public.claim_anonymous_gifts(p_token_hash text, p_new_owner uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anon uuid;
  v_moved integer;
begin
  if p_new_owner is null then
    raise exception 'unauthenticated' using errcode = 'O4401';
  end if;

  delete from public.owner_claims c
  where c.token_hash = p_token_hash and c.expires_at > now()
  returning c.anon_owner into v_anon;
  if v_anon is null then
    raise exception 'claim_not_found' using errcode = 'O4404';
  end if;
  if v_anon = p_new_owner then
    return 0;
  end if;
  if not exists (select 1 from auth.users u where u.id = p_new_owner and not u.is_anonymous) then
    raise exception 'new_owner_anonymous' using errcode = 'O4422';
  end if;

  -- create_gift와 같은 잠금으로 두 사용자의 동시 생성·이전을 줄 세운다.
  perform pg_advisory_xact_lock(hashtextextended(least(v_anon, p_new_owner)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(greatest(v_anon, p_new_owner)::text, 0));

  with moved as (
    update public.gifts g set
      owner_id = p_new_owner,
      expires_at = case when g.first_published_at is null then null
        else greatest(g.expires_at, g.first_published_at + public.retention_interval(false)) end,
      draft_expires_at = case when g.first_published_at is null
        then greatest(g.draft_expires_at, g.updated_at + public.retention_interval(false))
        else greatest(g.expires_at, g.first_published_at + public.retention_interval(false)) end
    where g.owner_id = v_anon and g.status <> 'deleted' and g.draft_expires_at > now()
    returning g.id
  ), assets_moved as (
    update public.assets a set owner_id = p_new_owner
    from moved m where a.gift_id = m.id
    returning a.id
  )
  select count(*) into v_moved from moved;

  return v_moved;
end;
$$;

revoke execute on function
  public.create_owner_claim(uuid, text),
  public.claim_anonymous_gifts(text, uuid)
from public, anon, authenticated;
grant execute on function
  public.create_owner_claim(uuid, text),
  public.claim_anonymous_gifts(text, uuid)
to service_role;
