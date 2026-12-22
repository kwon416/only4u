-- X16 시나리오: 만료 후 제작자 읽기 차단(04), 파일 삭제 대기열(07), 사진 합계(08), 없을 때만 만들기(09), 이전 토큰 정리(12)
reset role;
insert into auth.users (id, is_anonymous) values
  ('a9000000-0000-4000-8000-000000000001', false),
  ('a9000000-0000-4000-8000-000000000002', true),
  ('a9000000-0000-4000-8000-000000000003', false),
  ('a9000000-0000-4000-8000-000000000004', true);

-- 브라우저 역할은 새 함수·대기열에 접근할 수 없다
set role authenticated;
select t.expect_error('select * from public.list_storage_deletes(10)', '42501', 'X16: authenticated는 list_storage_deletes 실행 불가');
select t.expect_error($q$select public.ack_storage_deletes(array['x'])$q$, '42501', 'X16: authenticated는 ack_storage_deletes 실행 불가');
select t.expect_error('select public.cleanup_expired_owner_claims()', '42501', 'X16: authenticated는 cleanup_expired_owner_claims 실행 불가');
select t.expect_error('select public.create_gift_if_none(gen_random_uuid(), false)', '42501', 'X16: authenticated는 create_gift_if_none 실행 불가');
select t.expect_error('select * from public.get_owner_asset(gen_random_uuid(), gen_random_uuid())', '42501', 'X16: authenticated는 get_owner_asset 실행 불가');
select t.expect_error('select * from public.storage_delete_queue', '42501', 'X16: authenticated는 삭제 대기열 조회 불가');
reset role;
set role anon;
select t.expect_error('select public.create_gift_if_none(gen_random_uuid(), true)', '42501', 'X16: anon은 create_gift_if_none 실행 불가');
select t.expect_error('select * from public.storage_delete_queue', '42501', 'X16: anon은 삭제 대기열 조회 불가');
reset role;

set role service_role;
do $$
declare
  G constant uuid := 'a9000000-0000-4000-8000-000000000001';
  A constant uuid := 'a9000000-0000-4000-8000-000000000002';
  H constant uuid := 'a9000000-0000-4000-8000-000000000003';
  ANON2 constant uuid := 'a9000000-0000-4000-8000-000000000004';
  gx uuid; gy uuid; a1 uuid; a2 uuid; a3 uuid; a4 uuid; a5 uuid; rev int; doc jsonb; n int;
  paths text[];
begin
  -- 04 만료 후 제작자 읽기 -------------------------------------------------
  gx := public.create_gift(G, false);
  select asset_id into a1 from public.create_asset(G, gx, 'image/jpeg', 1234);
  perform * from public.begin_asset_processing(G, a1);
  perform public.finish_asset_processing(G, a1, 'display/' || gx || '/' || a1 || '.webp', 800, 600, 1000, null);
  doc := public.empty_draft_document() || jsonb_build_object('recipientName', '눈사람', 'senderName', '루돌프', 'letter', '합성 편지',
    'photos', jsonb_build_array(jsonb_build_object('id', 'p1', 'assetId', a1, 'caption', '합성 설명')));
  select s.revision into rev from public.save_draft(G, false, gx, 1, doc) s;

  perform t.ok((select document ->> 'letter' = '합성 편지' and not is_expired from public.get_draft(G, gx)), 'X16 04: 유효한 선물은 본문 반환');
  perform t.ok((select bytes = 1234 and state = 'ready' from public.get_owner_asset(G, a1)), 'X16 08: 제작자 사진 조회가 원본 크기를 돌려줌');

  update public.gifts set draft_expires_at = now() - interval '1 minute' where id = gx;
  perform t.ok((select is_expired and document = public.empty_draft_document() from public.get_draft(G, gx)), 'X16 04: 만료되면 본문 대신 빈 문서');
  perform t.ok((select revision = rev and draft_expires_at < now() from public.get_draft(G, gx)), 'X16 04: 만료돼도 상태·만료일은 남음');
  perform t.ok((select count(*) = 0 from public.get_owner_asset(G, a1)), 'X16 04: 만료되면 사진·썸네일 조회 거부');
  perform t.ok((select count(*) = 1 from public.list_gifts(G) where gift_id = gx and is_expired), 'X16 04: 만료된 선물은 목록에 만료로 남음');
  perform public.delete_gift(G, gx);
  perform t.ok((select status = 'deleted' from public.gifts where id = gx), 'X16 04: 만료된 선물도 삭제 가능');

  -- 운영자 중지는 지금 동작 유지(본문 반환, 사진 조회 가능). 제품 결정 대기.
  gy := public.create_gift(H, false);
  update public.gifts set status = 'suspended' where id = gy;
  perform t.ok((select count(*) = 1 from public.get_draft(H, gy)), 'X16 04: 중지 상태 제작자 조회는 지금 동작 유지');

  -- 08 발행 시 원본 합계 60MB ---------------------------------------------
  gy := public.create_gift(H, false);
  select asset_id into a2 from public.create_asset(H, gy, 'image/jpeg', 15728640);
  select asset_id into a3 from public.create_asset(H, gy, 'image/jpeg', 15728640);
  select asset_id into a4 from public.create_asset(H, gy, 'image/jpeg', 15728640);
  foreach gx in array array[a2, a3, a4] loop
    perform * from public.begin_asset_processing(H, gx);
    perform public.finish_asset_processing(H, gx, 'display/' || gy || '/' || gx || '.webp', 800, 600, 1000, null);
  end loop;
  select asset_id into a5 from public.create_asset(H, gy, 'image/jpeg', 15728640);
  perform * from public.begin_asset_processing(H, a5);
  perform public.finish_asset_processing(H, a5, 'display/' || gy || '/' || a5 || '.webp', 800, 600, 1000, null);
  doc := public.empty_draft_document() || jsonb_build_object('recipientName', '눈사람', 'senderName', '루돌프', 'letter', '합성 편지',
    'photos', jsonb_build_array(
      jsonb_build_object('id', 'p1', 'assetId', a2, 'caption', ''), jsonb_build_object('id', 'p2', 'assetId', a3, 'caption', ''),
      jsonb_build_object('id', 'p3', 'assetId', a4, 'caption', ''), jsonb_build_object('id', 'p4', 'assetId', a5, 'caption', '')));
  select s.revision into rev from public.save_draft(H, false, gy, 1, doc) s;
  perform t.ok((select count(*) = 1 from public.publish_gift(H, false, gy, rev, gen_random_uuid())), 'X16 08: 정확히 60MiB는 발행됨');

  -- 1바이트 넘게: 1바이트짜리 사진을 하나 더 넣는다
  select asset_id into a1 from public.create_asset(H, gy, 'image/png', 1);
  perform * from public.begin_asset_processing(H, a1);
  perform public.finish_asset_processing(H, a1, 'display/' || gy || '/' || a1 || '.webp', 800, 600, 1000, null);
  -- X19부터 저장도 거절한다. 배포 전에 저장된 초과 문서를 직접 구성해 발행 방어도 확인한다.
  doc := doc || jsonb_build_object('photos', (doc -> 'photos') || jsonb_build_array(jsonb_build_object('id', 'p5', 'assetId', a1, 'caption', '')));
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, %s, %L)', H, gy, rev, doc),
    'O4422', 'X19 08: 60MiB에서 1바이트 넘으면 저장 거부');
  update public.drafts set document = doc where gift_id = gy;
  perform t.expect_error(format('select * from public.publish_gift(%L, false, %L, %s, gen_random_uuid())', H, gy, rev), 'O4422', 'X16 08: 60MiB에서 1바이트 넘으면 발행 거부');
  select s.revision into rev from public.save_draft(H, false, gy, rev,
    doc || jsonb_build_object('photos', jsonb_build_array(jsonb_build_object('id', 'p5', 'assetId', a1, 'caption', '')))) s;
  perform t.ok((select count(*) = 1 from public.publish_gift(H, false, gy, rev, gen_random_uuid())), 'X16 08: 사진을 빼면 다시 발행됨');

  -- 07 파일 삭제 대기열 ---------------------------------------------------
  -- 앞 파일이 남긴 대기열을 비운다
  delete from public.storage_delete_queue;
  update public.publications set superseded_at = now() - interval '2 hours' where gift_id = gy and superseded_at is not null;
  update public.assets set created_at = now() - interval '2 days' where id in (a2, a3, a4, a5);
  perform t.ok((select count(*) = 4 from public.delete_unused_assets(array[a2, a3, a4, a5, a1])), 'X16 07: 쓰지 않는 사진 4장 행 삭제, 쓰는 사진은 남김');
  perform t.ok((select count(*) = 1 from public.assets where id = a1), 'X16 07: 공개본 사진 유지');
  perform t.ok((select count(*) = 8 from public.storage_delete_queue), 'X16 07: 지운 사진의 원본·표시용 경로 8개가 대기열에 남음');
  select array_agg(path order by path) into paths from public.list_storage_deletes(100);
  perform t.ok(cardinality(paths) = 8, 'X16 07: 대기열 경로를 꺼냄');
  -- 파일 삭제 실패를 흉내: ack하지 않으면 다음 실행에도 그대로 나온다
  perform t.ok((select count(*) = 8 from public.list_storage_deletes(100)), 'X16 07: 삭제 실패한 경로는 다음 실행에 다시 나옴');
  perform t.ok((select min(attempts) = 2 from public.storage_delete_queue), 'X16 07: 시도 횟수 기록');
  perform t.ok((select count(*) = 3 from public.list_storage_deletes(3)), 'X16 07: 개수 제한');
  perform t.ok(public.ack_storage_deletes(paths[1:5]) = 5, 'X16 07: 삭제에 성공한 경로만 대기열에서 뺌');
  perform t.ok((select count(*) = 3 from public.storage_delete_queue), 'X16 07: 남은 경로 유지');
  perform public.ack_storage_deletes(paths);

  -- 09 없을 때만 만들기 ----------------------------------------------------
  delete from public.gifts g where g.owner_id = H and g.status = 'active' and g.active_publication_id is null;
  update public.gifts set draft_expires_at = now() - interval '1 minute', expires_at = case when expires_at is null then null else now() - interval '1 minute' end where owner_id = H;
  gx := public.create_gift_if_none(H, false);
  perform t.ok(gx is not null, 'X16 09: 유효한 선물이 없으면 새로 만듦');
  perform t.ok(public.create_gift_if_none(H, false) is null, 'X16 09: 이미 있으면 만들지 않음(다시 들어와도 1개)');
  perform t.ok((select count(*) = 1 from public.gifts where owner_id = H and status = 'active' and draft_expires_at > now()), 'X16 09: 유효한 선물 1개');
  update public.gifts set status = 'suspended' where id = gx;
  gy := public.create_gift_if_none(H, false);
  perform t.ok(gy is not null and gy <> gx, 'X16 09: 중지된 선물만 있으면 새로 만듦');
  gx := public.create_gift_if_none(ANON2, true);
  perform t.ok(gx is not null, 'X16 09: 비로그인도 없으면 만듦');
  perform t.ok(public.create_gift_if_none(ANON2, true) is null, 'X16 09: 비로그인도 있으면 만들지 않음');
  perform t.expect_error('select public.create_gift_if_none(null, false)', 'O4401', 'X16 09: 사용자 없으면 거부');

  -- 12 만료된 이전 토큰 정리 ------------------------------------------------
  delete from public.owner_claims;
  perform public.create_owner_claim(A, repeat('a', 64));
  perform public.create_owner_claim(ANON2, repeat('b', 64));
  update public.owner_claims set expires_at = now() - interval '1 minute' where token_hash = repeat('a', 64);
  perform t.ok(public.cleanup_expired_owner_claims() = 1, 'X16 12: 만료된 이전 토큰만 지움');
  perform t.ok((select count(*) = 1 from public.owner_claims where token_hash = repeat('b', 64)), 'X16 12: 유효한 이전 토큰은 남음');
  perform t.ok(public.cleanup_expired_owner_claims() = 0, 'X16 12: 다시 돌려도 지울 것 없음');
end;
$$;
reset role;
