-- X16 서버 보관·정리 보완 (X14 보고서 04·07·08·09·12)
--
-- 이 파일은 지금 운영 중인 앱 코드와도 함께 동작하도록 만든다(함수 이름·인자는 그대로, 돌려주는 열만 늘림).
-- 그래서 운영에는 이 마이그레이션을 먼저 적용하고, 그다음 앱을 배포한다.
--
-- 04 만료된 선물은 제작자에게도 본문·사진을 새로 주지 않는다(삭제만 할 수 있게 최소 정보만 남긴다).
-- 07 쓰지 않는 사진의 파일 삭제가 실패해도 경로를 잃지 않게 삭제 대기열에 남긴다.
-- 08 저장된 사진의 원본 크기를 돌려주고, 발행 때 선택된 사진의 원본 합계 60MB를 다시 검사한다.
-- 09 '선물이 없으면 하나 만들기'를 한 트랜잭션에서 처리한다(GET 렌더 중 생성 제거용).
-- 12 만료된 구글 저장(이전) 토큰 해시를 정기 정리에서 지운다.

-- ---------------------------------------------------------------------------
-- 04 제작자 초안 조회: 만료됐으면 빈 문서를 돌려준다. 목록·상태·만료일·삭제에 필요한 값은 그대로 둔다.
--    운영자 중지(suspended)는 지금 동작(본문 반환, 화면은 '수정할 수 없음'만 표시)을 유지한다. 제품 결정 대기.
-- ---------------------------------------------------------------------------
create or replace function public.get_draft(p_owner uuid, p_gift_id uuid)
returns table (
  gift_id uuid,
  status text,
  revision integer,
  document jsonb,
  draft_expires_at timestamptz,
  first_published_at timestamptz,
  expires_at timestamptz,
  is_expired boolean,
  published_revision integer
)
language sql
stable
set search_path = ''
as $$
  select g.id, g.status, d.revision,
         case when g.draft_expires_at <= now() then public.empty_draft_document() else d.document end,
         g.draft_expires_at, g.first_published_at, g.expires_at, g.draft_expires_at <= now(), p.draft_revision
  from public.gifts g
  join public.drafts d on d.gift_id = g.id
  left join public.publications p on p.id = g.active_publication_id
  where p_owner is not null and g.owner_id = p_owner and g.id = p_gift_id and g.status <> 'deleted'
$$;

-- 제작자 사진 조회: 만료된 선물의 사진은 돌려주지 않는다. 원본 크기(declared_bytes)를 함께 돌려준다(08).
-- 반환 열이 바뀌므로 다시 만든다. 지금 앱 코드는 열 이름으로 읽으므로 열이 늘어도 그대로 동작한다.
drop function public.get_owner_asset(uuid, uuid);
create function public.get_owner_asset(p_owner uuid, p_asset_id uuid)
returns table (
  asset_id uuid,
  gift_id uuid,
  state text,
  display_path text,
  width integer,
  height integer,
  failure_code text,
  bytes integer
)
language sql
stable
set search_path = ''
as $$
  select a.id, a.gift_id, a.state, a.display_path, a.width, a.height, a.failure_code, a.declared_bytes
  from public.assets a
  join public.gifts g on g.id = a.gift_id
  where p_owner is not null and a.id = p_asset_id and a.owner_id = p_owner
    and g.owner_id = p_owner and g.status <> 'deleted' and g.draft_expires_at > now()
$$;

revoke execute on function public.get_draft(uuid, uuid), public.get_owner_asset(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.get_draft(uuid, uuid), public.get_owner_asset(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 07 파일 삭제 대기열. 쓰지 않는 사진의 행을 지울 때 그 파일 경로를 같은 트랜잭션에서 여기에 넣는다.
--    서버가 파일 삭제에 성공한 경로만 지운다(ack). 실패하면 다음 실행이 다시 지운다.
-- ---------------------------------------------------------------------------
create table public.storage_delete_queue (
  path text primary key check (char_length(path) between 1 and 300),
  enqueued_at timestamptz not null default now(),
  attempts integer not null default 0
);
create index storage_delete_queue_enqueued_idx on public.storage_delete_queue (enqueued_at);
alter table public.storage_delete_queue enable row level security;
revoke all on public.storage_delete_queue from public, anon, authenticated;
grant all on public.storage_delete_queue to service_role;

-- 행을 지우고(그사이 다시 쓰이게 된 사진은 남김), 지운 사진의 파일 경로를 대기열에 넣는다.
-- 지운 사진 ID를 돌려주는 형식은 그대로다.
create or replace function public.delete_unused_assets(p_asset_ids uuid[])
returns table (asset_id uuid)
language plpgsql
set search_path = ''
as $$
begin
  return query
  with gone as (
    delete from public.assets a
    where a.id = any (p_asset_ids) and not public.asset_in_use(a.gift_id, a.id)
    returning a.id, a.original_path, a.display_path
  ), queued as (
    insert into public.storage_delete_queue (path)
    select p from gone g, unnest(array_remove(array[g.original_path, g.display_path], null)) p
    on conflict (path) do nothing
  )
  select g.id from gone g;
end;
$$;

-- 지울 파일 경로(오래된 것부터). 꺼낼 때마다 시도 횟수를 늘린다.
create function public.list_storage_deletes(p_limit integer)
returns table (path text)
language sql
set search_path = ''
as $$
  update public.storage_delete_queue q set attempts = q.attempts + 1
  where q.path in (
    select q2.path from public.storage_delete_queue q2
    order by q2.enqueued_at, q2.path
    limit greatest(p_limit, 0)
  )
  returning q.path
$$;

-- 파일 삭제에 성공한 경로를 대기열에서 뺀다. 뺀 개수를 돌려준다.
create function public.ack_storage_deletes(p_paths text[])
returns integer
language plpgsql
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.storage_delete_queue q where q.path = any (p_paths);
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- 12 만료된 구글 저장(이전) 토큰 해시를 지운다. 유효한 토큰은 건드리지 않는다.
-- ---------------------------------------------------------------------------
create function public.cleanup_expired_owner_claims()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.owner_claims c where c.expires_at <= now();
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- 09 유효한 선물이 없을 때만 새로 만든다. 있으면 null.
--    create_gift와 같은 사용자 잠금으로 동시 요청을 줄 세워, 동시에 들어와도 1개만 만든다.
--    '유효한 선물'은 삭제·만료·운영자 중지가 아닌 선물이다(기존 /my?new=1 판단과 같다).
-- ---------------------------------------------------------------------------
create function public.create_gift_if_none(p_owner uuid, p_owner_is_anonymous boolean)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_owner is null then
    raise exception 'unauthenticated' using errcode = 'O4401';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 0));

  if exists (
    select 1 from public.gifts
    where owner_id = p_owner and status = 'active' and draft_expires_at > now()
  ) then
    return null;
  end if;

  -- 비로그인 1개 제한(중지된 선물도 센다)은 create_gift가 그대로 검사한다. 같은 트랜잭션이라 잠금은 다시 잡아도 된다.
  return public.create_gift(p_owner, p_owner_is_anonymous);
end;
$$;

-- ---------------------------------------------------------------------------
-- 08 발행: 사진 1~12장 + 선택된 사진의 원본 합계 60MB(62,914,560바이트) 검사.
--    본문은 20261214000000_wrap_photos12.sql의 publish_gift와 같고, 합계 검사만 더했다.
--    저장(save_draft)에서는 검사하지 않는다. 합계가 넘어도 쓴 글은 저장돼야 하기 때문이다.
-- ---------------------------------------------------------------------------
create or replace function public.publish_gift(
  p_owner uuid,
  p_owner_is_anonymous boolean,
  p_gift_id uuid,
  p_expected_revision integer,
  p_idempotency_key uuid
)
returns table (publication_id uuid, share_token text, expires_at timestamptz)
language plpgsql
set search_path = ''
as $$
declare
  g public.gifts;
  d public.drafts;
  r public.publish_requests;
  v_asset_ids uuid[];
  v_ready_count integer;
  v_sequence integer;
  v_publication_id uuid;
begin
  g := public.lock_owned_gift(p_owner, p_gift_id);

  select * into r from public.publish_requests pr
  where pr.gift_id = p_gift_id and pr.idempotency_key = p_idempotency_key;
  if found then
    if r.draft_revision <> p_expected_revision then
      raise exception 'idempotency_key_reused' using errcode = 'O4409';
    end if;
    return query select r.publication_id, g.share_token, g.expires_at;
    return;
  end if;

  perform public.assert_editable(g);

  select * into d from public.drafts dr where dr.gift_id = p_gift_id;
  if d.revision <> p_expected_revision then
    raise exception 'conflict' using errcode = 'O4409', detail = 'current_revision=' || d.revision;
  end if;
  perform public.assert_draft_shape(p_gift_id, d.document);

  select coalesce(array_agg((p ->> 'assetId')::uuid order by ord), '{}')
  into v_asset_ids
  from jsonb_array_elements(d.document -> 'photos') with ordinality as t (p, ord);

  if cardinality(v_asset_ids) < 1 or cardinality(v_asset_ids) > 12
     or cardinality(v_asset_ids) <> (select count(distinct x) from unnest(v_asset_ids) x) then
    raise exception 'invalid_photo_count' using errcode = 'O4422';
  end if;

  select count(*) into v_ready_count from public.assets a
  where a.id = any (v_asset_ids) and a.gift_id = p_gift_id and a.state = 'ready';
  if v_ready_count <> cardinality(v_asset_ids) then
    raise exception 'photos_not_ready' using errcode = 'O4422';
  end if;

  if (
    select coalesce(sum(a.declared_bytes), 0) from public.assets a
    where a.id = any (v_asset_ids) and a.gift_id = p_gift_id
  ) > 62914560 then
    raise exception 'photo_total_limit' using errcode = 'O4422';
  end if;

  select coalesce(max(p.sequence), 0) + 1 into v_sequence
  from public.publications p where p.gift_id = p_gift_id;

  insert into public.publications (gift_id, sequence, draft_revision, snapshot, asset_ids)
  values (p_gift_id, v_sequence, d.revision, d.document, v_asset_ids)
  returning id into v_publication_id;

  update public.publications p set superseded_at = now()
  where p.gift_id = p_gift_id and p.id <> v_publication_id and p.superseded_at is null;

  if g.first_published_at is null then
    g.first_published_at := now();
    g.expires_at := now() + public.retention_interval(p_owner_is_anonymous);
    g.share_token := rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  end if;

  update public.gifts
  set active_publication_id = v_publication_id,
      first_published_at = g.first_published_at,
      expires_at = g.expires_at,
      draft_expires_at = g.expires_at,
      share_token = g.share_token,
      updated_at = now()
  where id = p_gift_id;

  insert into public.publish_requests (gift_id, idempotency_key, draft_revision, publication_id)
  values (p_gift_id, p_idempotency_key, d.revision, v_publication_id);

  return query select v_publication_id, g.share_token, g.expires_at;
end;
$$;

revoke execute on function
  public.delete_unused_assets(uuid[]),
  public.list_storage_deletes(integer),
  public.ack_storage_deletes(text[]),
  public.cleanup_expired_owner_claims(),
  public.create_gift_if_none(uuid, boolean),
  public.publish_gift(uuid, boolean, uuid, integer, uuid)
from public, anon, authenticated;
grant execute on function
  public.delete_unused_assets(uuid[]),
  public.list_storage_deletes(integer),
  public.ack_storage_deletes(text[]),
  public.cleanup_expired_owner_claims(),
  public.create_gift_if_none(uuid, boolean),
  public.publish_gift(uuid, boolean, uuid, integer, uuid)
to service_role;
