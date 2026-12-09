-- 운영자 신고 조회. 중지된 선물도 해제할 수 있도록 포함하고, 삭제된 선물은 제외한다.
create function public.operator_find_gift(p_token text)
returns table (gift_id uuid, status text, is_published boolean, expires_at timestamptz)
language sql
stable
set search_path = ''
as $$
  select g.id, g.status, g.first_published_at is not null, g.expires_at
  from public.gifts g
  where g.share_token = p_token and g.status <> 'deleted'
$$;

-- DB 기반 추정치: 아직 지워지지 않은 원본 예약 크기와 표시용 바이트 합계.
-- 업로드되지 않은 예약은 포함하며, 행 삭제 후 파일 정리에 실패한 사진은 포함할 수 없다.
create function public.photo_storage_usage()
returns bigint
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(
    case when a.original_deleted_at is null then a.declared_bytes::bigint else 0 end
    + coalesce(a.display_bytes, 0)::bigint
  ), 0)::bigint
  from public.assets a
$$;

comment on function public.photo_storage_usage() is
  'DB 추정치. 미삭제 원본의 예약 바이트와 남아 있는 표시용 사진 행의 바이트 합계이며 실제 Storage 크기와 다를 수 있다.';

revoke execute on function public.operator_find_gift(text), public.photo_storage_usage() from public, anon, authenticated;
grant execute on function public.operator_find_gift(text), public.photo_storage_usage() to service_role;
