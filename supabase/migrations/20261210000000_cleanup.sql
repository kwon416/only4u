-- W7 정리 작업(하루 1회 cron). 접근 차단은 요청마다 DB 함수가 하므로, 여기서는 남은 데이터·파일을 실제로 지운다.
-- 순서: 교체된 공개본 → 삭제·만료 선물 → 쓰지 않는 사진 → 남은 원본.
-- 삭제·만료 선물은 저장소 파일을 먼저 지우고 성공한 것만 행을 지운다. 쓰지 않는 사진은 행을 먼저 지운다(아래 설명).
-- 모든 함수는 서버(service_role) 전용이며 사진·편지 내용을 돌려주지 않는다(경로·ID만).

-- 1) 교체된 지 1시간이 지난 공개본. 이 시점부터는 수신 세션 고정으로도 열 수 없다.
create function public.cleanup_superseded_publications()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.publications p
  where p.superseded_at is not null and p.superseded_at <= now() - interval '1 hour';
  get diagnostics n = row_count;
  return n;
end;
$$;

-- 2) 영구 삭제할 선물: 제작자·운영자가 삭제했거나 보관 기간이 끝난 선물(발행본은 draft_expires_at = expires_at).
create function public.cleanup_due_gifts(p_limit integer)
returns table (gift_id uuid)
language sql
stable
set search_path = ''
as $$
  select g.id
  from public.gifts g
  where g.status = 'deleted' or g.draft_expires_at <= now()
  order by coalesce(g.deleted_at, g.draft_expires_at)
  limit greatest(p_limit, 0)
$$;

-- 저장소 파일을 지운 뒤 호출한다. 그사이 상태가 바뀌지 않았는지(여전히 삭제·만료인지) 다시 확인하고 행을 지운다.
-- 초안·사진·공개본·발행 요청 행은 외래 키로 함께 지워진다. 운영 기록(moderation_log)은 남는다.
create function public.purge_gift(p_gift_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  delete from public.gifts g
  where g.id = p_gift_id and (g.status = 'deleted' or g.draft_expires_at <= now());
  return found;
end;
$$;

-- 사진이 지금 쓰이는지: 현재 초안이나 아직 열 수 있는 공개본(교체 후 1시간 이내 포함)이 가리키면 쓰는 중이다.
create function public.asset_in_use(p_gift_id uuid, p_asset_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.drafts d, jsonb_array_elements(d.document -> 'photos') ph
    where d.gift_id = p_gift_id and ph ->> 'assetId' = p_asset_id::text
  ) or exists (
    select 1 from public.publications p
    where p.gift_id = p_gift_id and p_asset_id = any (p.asset_ids)
      and (p.superseded_at is null or p.superseded_at > now() - interval '1 hour')
  )
$$;

-- 3) 쓰지 않는 사진: 끝나지 않은 업로드(6시간), 거부된 사진(1시간), 초안에서 빠진 사진(1일).
--    편집 중 막 올린 사진이 자동 저장 전에 지워지지 않도록 시간 여유를 둔다.
create function public.cleanup_unused_assets(p_limit integer)
returns table (asset_id uuid, paths text[])
language sql
stable
set search_path = ''
as $$
  select a.id, array_remove(array[a.original_path, a.display_path], null)
  from public.assets a
  join public.gifts g on g.id = a.gift_id
  where g.status <> 'deleted' and g.draft_expires_at > now()
    and (
      (a.state in ('uploading', 'processing') and a.created_at <= now() - interval '6 hours')
      or (a.state = 'rejected' and a.created_at <= now() - interval '1 hour')
      or (a.state = 'ready' and a.created_at <= now() - interval '1 day')
    )
    and not public.asset_in_use(a.gift_id, a.id)
  order by a.created_at
  limit greatest(p_limit, 0)
$$;

-- 행을 먼저 지우고(그사이 다시 쓰이게 된 사진은 남김), 실제로 지운 사진 ID만 돌려준다. 서버는 그 사진의 파일만 지운다.
-- 파일 삭제가 실패해 남은 파일은 선물이 영구 삭제될 때 선물 폴더 단위로 함께 지워진다.
create function public.delete_unused_assets(p_asset_ids uuid[])
returns table (asset_id uuid)
language sql
set search_path = ''
as $$
  delete from public.assets a
  where a.id = any (p_asset_ids) and not public.asset_in_use(a.gift_id, a.id)
  returning a.id
$$;

-- 4) 변환이 끝났는데 원본 삭제 기록이 없는 사진(처리 중 삭제 실패 등). 처리 직후 지우므로 10분 여유만 둔다.
create function public.cleanup_leftover_originals(p_limit integer)
returns table (asset_id uuid, original_path text)
language sql
stable
set search_path = ''
as $$
  select a.id, a.original_path
  from public.assets a
  where a.state in ('ready', 'rejected') and a.original_deleted_at is null
    and coalesce(a.processed_at, a.created_at) <= now() - interval '10 minutes'
  order by a.created_at
  limit greatest(p_limit, 0)
$$;

create function public.mark_originals_deleted(p_asset_ids uuid[])
returns integer
language plpgsql
set search_path = ''
as $$
declare
  n integer;
begin
  update public.assets a set original_deleted_at = now()
  where a.id = any (p_asset_ids) and a.original_deleted_at is null;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- 5) 익명 사용자 정리용: 주어진 사용자 중 선물 행이 남아 있는 사용자. 선물이 없는 사용자만 지운다.
create function public.owners_with_gifts(p_owners uuid[])
returns table (owner_id uuid)
language sql
stable
set search_path = ''
as $$
  select distinct g.owner_id from public.gifts g where g.owner_id = any (p_owners)
$$;

revoke execute on function
  public.cleanup_superseded_publications(),
  public.cleanup_due_gifts(integer),
  public.purge_gift(uuid),
  public.asset_in_use(uuid, uuid),
  public.cleanup_unused_assets(integer),
  public.delete_unused_assets(uuid[]),
  public.cleanup_leftover_originals(integer),
  public.mark_originals_deleted(uuid[]),
  public.owners_with_gifts(uuid[])
from public, anon, authenticated;
grant execute on function
  public.cleanup_superseded_publications(),
  public.cleanup_due_gifts(integer),
  public.purge_gift(uuid),
  public.asset_in_use(uuid, uuid),
  public.cleanup_unused_assets(integer),
  public.delete_unused_assets(uuid[]),
  public.cleanup_leftover_originals(integer),
  public.mark_originals_deleted(uuid[]),
  public.owners_with_gifts(uuid[])
to service_role;
