-- 운영 점검 집계(upkeep_status)
begin;
insert into auth.users (id, is_anonymous) values ('a9300000-0000-4000-8000-000000000001', false);
set role service_role;
do $$
declare
  u constant uuid := 'a9300000-0000-4000-8000-000000000001';
  g uuid;
  before_status record;
  s record;
begin
  select * into before_status from public.upkeep_status();
  g := public.create_gift(u, false);
  select * into s from public.upkeep_status();
  perform t.ok(s.overdue_gifts = before_status.overdue_gifts, '운영 점검: 유효한 선물은 세지 않음');

  update public.gifts set draft_expires_at = now() - interval '23 hours' where id = g;
  select * into s from public.upkeep_status();
  perform t.ok(s.overdue_gifts = before_status.overdue_gifts, '운영 점검: 만료 후 24시간 안에는 정상');

  update public.gifts set draft_expires_at = now() - interval '25 hours' where id = g;
  select * into s from public.upkeep_status();
  perform t.ok(s.overdue_gifts = before_status.overdue_gifts + 1, '운영 점검: 만료 후 24시간이 지나면 밀림');

  update public.gifts set draft_expires_at = now() + interval '1 day', status = 'deleted', deleted_at = now() - interval '25 hours' where id = g;
  select * into s from public.upkeep_status();
  perform t.ok(s.overdue_gifts = before_status.overdue_gifts + 1, '운영 점검: 삭제 후 24시간이 지나면 밀림');

  insert into public.storage_delete_queue (path, attempts) values ('display/upkeep-a.webp', 9), ('display/upkeep-b.webp', 10);
  select * into s from public.upkeep_status();
  perform t.ok(s.exhausted_deletes = before_status.exhausted_deletes + 1, '운영 점검: 재시도 상한에 닿은 파일만 셈');
end;
$$;
reset role;
select t.ok(not has_function_privilege('anon', 'public.upkeep_status()', 'execute')
  and not has_function_privilege('authenticated', 'public.upkeep_status()', 'execute'), '운영 점검: 브라우저 역할은 실행 불가');
rollback;
