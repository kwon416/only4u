-- X19: 중복 경로 방지, 공정한 재시도 순서와 시도 횟수 상한.
reset role;
begin;
insert into auth.users (id, is_anonymous) values ('a9100000-0000-4000-8000-000000000001', false);

set role authenticated;
select t.expect_error('select * from public.list_storage_deletes(10)', '42501', 'X19: authenticated는 삭제 대기열 실행 불가');
select t.expect_error('select public.count_exhausted_storage_deletes()', '42501', 'X19: authenticated는 상한 집계 실행 불가');
reset role;
set role anon;
select t.expect_error('select * from public.list_storage_deletes(10)', '42501', 'X19: anon은 삭제 대기열 실행 불가');
select t.expect_error('select public.count_exhausted_storage_deletes()', '42501', 'X19: anon은 상한 집계 실행 불가');
reset role;

set role service_role;
do $$
declare
  owner_id constant uuid := 'a9100000-0000-4000-8000-000000000001';
  gift_id uuid;
  asset_id uuid;
  original text;
  picked text[];
begin
  delete from public.storage_delete_queue;

  -- 이미 등록된 경로의 사진 행을 정리해도 대기열에 한 행만 남고 시도 횟수를 잃지 않는다.
  gift_id := public.create_gift(owner_id, false);
  select a.asset_id, a.original_path into asset_id, original
    from public.create_asset(owner_id, gift_id, 'image/png', 100) a;
  insert into public.storage_delete_queue (path, attempts) values (original, 3);
  perform t.ok((select count(*) = 1 from public.delete_unused_assets(array[asset_id])), 'X19: 중복 경로가 있어도 미사용 사진 행 삭제');
  perform t.ok((select count(*) = 1 and min(attempts) = 3 from public.storage_delete_queue q where q.path = original),
    'X19: 같은 경로는 한 행만 남고 시도 횟수 유지');
  perform public.ack_storage_deletes(array[original]);

  -- 여러 번 실패한 오래된 경로보다 덜 시도한 경로가 우선이다.
  -- 같은 횟수라면 오래된 경로부터 꺼낸다.
  insert into public.storage_delete_queue (path, enqueued_at, attempts) values
    ('originals/x19/old-failed', now() - interval '6 days', 9),
    ('originals/x19/new-first', now() - interval '2 days', 0),
    ('originals/x19/new-second', now() - interval '1 day', 0),
    ('originals/x19/exhausted', now() - interval '7 days', 10),
    ('originals/x19/over-limit', now() - interval '8 days', 11);

  select array_agg(q.path order by q.ordinality) into picked
    from public.list_storage_deletes(2) with ordinality q;
  perform t.ok(picked = array['originals/x19/new-first', 'originals/x19/new-second'],
    'X19: 덜 시도한 경로 우선, 같은 횟수는 오래된 경로 우선');
  perform t.ok(public.ack_storage_deletes(picked) = 2, 'X19: 새 경로부터 정리 가능');

  perform t.ok(public.count_exhausted_storage_deletes() = 2, 'X19: 상한에 도달하거나 초과한 경로 집계');
  select array_agg(q.path) into picked from public.list_storage_deletes(10) q;
  perform t.ok(picked = array['originals/x19/old-failed'], 'X19: 9회 실패 경로는 마지막 1회 시도');
  -- 마지막 시도도 실패했다고 가정하고 ack하지 않는다.
  perform t.ok((select count(*) = 0 from public.list_storage_deletes(10)), 'X19: 10회 시도 후 다시 꺼내지 않음');
  perform t.ok(public.count_exhausted_storage_deletes() = 3, 'X19: 이번 실행에서 상한에 도달한 경로도 집계');
  perform t.ok((select attempts = 11 from public.storage_delete_queue where path = 'originals/x19/over-limit'),
    'X19: 이미 상한을 넘긴 경로의 시도 횟수 불변');
end;
$$;
reset role;
rollback;
