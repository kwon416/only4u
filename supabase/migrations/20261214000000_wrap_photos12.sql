-- 선물 포장(wrap)과 사진 12장(2026-12-14 결정).
-- 운영 적용은 사용자 승인 후, 앱 배포보다 먼저 한다. 6장 이하·wrap 없는 기존 문서도 그대로 통과하므로 먼저 적용해도 안전하다.
-- 앱만 먼저 배포하면 7장 이상 초안의 저장·발행이 실패한다.

-- 초안 구조 확인: 사진 12장까지, wrap이 있으면 세 포장 중 하나.
create or replace function public.assert_draft_shape(p_gift_id uuid, p_document jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_photo jsonb;
begin
  if octet_length(p_document::text) > 524288 then
    raise exception 'document_too_large' using errcode = 'O4413';
  end if;
  if jsonb_typeof(p_document) <> 'object'
     or p_document ->> 'schemaVersion' is distinct from '1'
     or p_document ->> 'rendererVersion' is distinct from 'xmas-v1'
     or jsonb_typeof(p_document -> 'recipientName') is distinct from 'string'
     or jsonb_typeof(p_document -> 'senderName') is distinct from 'string'
     or jsonb_typeof(p_document -> 'letter') is distinct from 'string'
     or jsonb_typeof(p_document -> 'giftHint') is distinct from 'string'
     or jsonb_typeof(p_document -> 'photos') is distinct from 'array'
     or jsonb_array_length(p_document -> 'photos') > 12
     or (p_document ? 'wrap' and (jsonb_typeof(p_document -> 'wrap') is distinct from 'string'
         or (p_document ->> 'wrap') not in ('snow-night', 'red-ribbon', 'fireplace'))) then
    raise exception 'invalid_document' using errcode = 'O4422';
  end if;

  -- 초안이 가리키는 사진은 모두 이 선물에 올린 사진이어야 한다(타인 사진 ID 참조 차단).
  for v_photo in select * from jsonb_array_elements(p_document -> 'photos') loop
    if jsonb_typeof(v_photo -> 'assetId') is distinct from 'string'
       or (v_photo ->> 'assetId') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or not exists (
         select 1 from public.assets a
         where a.id = (v_photo ->> 'assetId')::uuid and a.gift_id = p_gift_id
       ) then
      raise exception 'invalid_photo_reference' using errcode = 'O4422';
    end if;
  end loop;
end;
$$;

-- 발행: 사진 1~12장.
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

-- 재발행 때 사진 사용 동의를 다시 물을지 정하려고, 현재 공개본에 들어간 사진 목록을 돌려준다.
-- 소유자가 아니거나 삭제된 선물이면 null, 공개본이 없으면 빈 배열. get_draft와 같은 소유권 조건이다.
create function public.get_published_asset_ids(p_owner uuid, p_gift_id uuid)
returns uuid[]
language sql
stable
set search_path = ''
as $$
  select coalesce(p.asset_ids, '{}'::uuid[])
  from public.gifts g
  left join public.publications p on p.id = g.active_publication_id
  where p_owner is not null and g.owner_id = p_owner and g.id = p_gift_id and g.status <> 'deleted'
$$;

revoke execute on function public.get_published_asset_ids(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_published_asset_ids(uuid, uuid) to service_role;
