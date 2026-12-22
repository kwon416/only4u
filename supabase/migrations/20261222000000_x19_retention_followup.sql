-- X19: 사진 삭제 대기열 재시도 보완.
-- X16에서 path 기본 키와 delete_unused_assets의 ON CONFLICT (path) DO NOTHING을
-- 이미 적용했다. 운영 데이터에도 중복 경로가 존재할 수 없다.

create index if not exists storage_delete_queue_retry_idx
  on public.storage_delete_queue (attempts, enqueued_at, path);

-- 덜 시도한 경로부터, 같은 횟수라면 오래된 경로부터 꺼낸다.
-- 10번 시도한 경로는 보존하되 자동 재시도에서 제외한다.
create or replace function public.list_storage_deletes(p_limit integer)
returns table (path text)
language sql
set search_path = ''
as $$
  with picked as (
    select q.path, q.attempts, q.enqueued_at
    from public.storage_delete_queue q
    where q.attempts < 10
    order by q.attempts, q.enqueued_at, q.path
    limit greatest(p_limit, 0)
    for update skip locked
  ), updated as (
    update public.storage_delete_queue q set attempts = q.attempts + 1
    from picked p where q.path = p.path
    returning q.path
  )
  select u.path from updated u join picked p on u.path = p.path
  order by p.attempts, p.enqueued_at, p.path
$$;

-- 자동 재시도 상한에 도달한 경로의 개수만 알려준다.
create or replace function public.count_exhausted_storage_deletes()
returns bigint
language sql
set search_path = ''
as $$
  select count(*) from public.storage_delete_queue q where q.attempts >= 10
$$;

revoke execute on function public.list_storage_deletes(integer), public.count_exhausted_storage_deletes()
from public, anon, authenticated;
grant execute on function public.list_storage_deletes(integer), public.count_exhausted_storage_deletes()
to service_role;

-- 예약 때만 신고 크기를 사용한다. 성공 시 같은 트랜잭션에서 실측값으로
-- 확정하면 기존 조회·발행·저장소 집계도 같은 값을 읽는다.
-- 원본이 이미 삭제된 과거 사진은 재측정할 수 없어 기존 값을 유지한다.
comment on column public.assets.declared_bytes is
  '업로드 예약 크기. X19 처리 성공 시 실제 내려받은 원본 바이트로 교체한다.';

create or replace function public.finish_measured_asset(
  p_owner uuid, p_asset_id uuid, p_display_path text,
  p_width integer, p_height integer, p_display_bytes integer, p_original_bytes integer
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_original_bytes is null or p_original_bytes not between 1 and 15728640 then
    raise exception 'file_too_large' using errcode = 'O4413';
  end if;

  -- 기존 함수가 소유권·선물 잠금·처리 상태·표시 경로를 확인한다.
  perform public.finish_asset_processing(
    p_owner, p_asset_id, p_display_path, p_width, p_height, p_display_bytes, null
  );
  update public.assets set declared_bytes = p_original_bytes where id = p_asset_id;
end;
$$;

-- X16 발행과 동일하게 현재 문서에서 선택한 사진만 합산한다.
create or replace function public.save_draft(
  p_owner uuid,
  p_owner_is_anonymous boolean,
  p_gift_id uuid,
  p_expected_revision integer,
  p_document jsonb
)
returns table (revision integer, draft_expires_at timestamptz)
language plpgsql
set search_path = ''
as $$
declare
  g public.gifts;
  v_revision integer;
  v_current integer;
begin
  g := public.lock_owned_gift(p_owner, p_gift_id);
  perform public.assert_editable(g);
  perform public.assert_draft_shape(p_gift_id, p_document);

  -- 편집기는 준비된 사진만 넣는다. 처리 전 ID를 직접 참조한 경우에도
  -- 신고값으로 한도를 우회하지 못하도록 실측 전에는 장당 최대치를 예약한다.
  if (
    select coalesce(sum(case when a.state in ('uploading', 'processing')
                             then 15728640 else a.declared_bytes end), 0)
    from jsonb_array_elements(p_document -> 'photos') as photo
    join public.assets a on a.id = (photo ->> 'assetId')::uuid
    where a.gift_id = p_gift_id
  ) > 62914560 then
    raise exception 'photo_total_limit' using errcode = 'O4422';
  end if;

  update public.drafts d
  set document = p_document, revision = d.revision + 1, updated_at = now()
  where d.gift_id = p_gift_id and d.revision = p_expected_revision
  returning d.revision into v_revision;

  if v_revision is null then
    select d.revision into v_current from public.drafts d where d.gift_id = p_gift_id;
    raise exception 'conflict' using errcode = 'O4409', detail = 'current_revision=' || v_current;
  end if;

  if g.first_published_at is null then
    update public.gifts
    set draft_expires_at = now() + public.retention_interval(p_owner_is_anonymous), updated_at = now()
    where id = p_gift_id
    returning gifts.draft_expires_at into g.draft_expires_at;
  else
    update public.gifts set updated_at = now() where id = p_gift_id;
  end if;

  return query select v_revision, g.draft_expires_at;
end;
$$;

revoke execute on function
  public.finish_measured_asset(uuid, uuid, text, integer, integer, integer, integer),
  public.save_draft(uuid, boolean, uuid, integer, jsonb)
from public, anon, authenticated;
grant execute on function
  public.finish_measured_asset(uuid, uuid, text, integer, integer, integer, integer),
  public.save_draft(uuid, boolean, uuid, integer, jsonb)
to service_role;
