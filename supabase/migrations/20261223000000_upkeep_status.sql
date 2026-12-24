-- 운영 점검(/api/health/upkeep)용 집계. 개수만 돌려주고 ID·경로·내용은 돌려주지 않는다.
-- overdue_gifts: 삭제·만료된 지 24시간이 지났는데 아직 지워지지 않은 선물(정리 작업이 밀렸다는 뜻)
-- exhausted_deletes: 자동 재시도 상한에 도달한 파일 삭제
create function public.upkeep_status()
returns table (overdue_gifts bigint, exhausted_deletes bigint)
language sql
stable
set search_path = ''
as $$
  select
    (select count(*) from public.gifts g
      where g.deleted_at <= now() - interval '24 hours' or g.draft_expires_at <= now() - interval '24 hours'),
    (select count(*) from public.storage_delete_queue q where q.attempts >= 10)
$$;

revoke execute on function public.upkeep_status() from public, anon, authenticated;
grant execute on function public.upkeep_status() to service_role;
