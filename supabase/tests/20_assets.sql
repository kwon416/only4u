-- 사진 처리(W4) 함수 시나리오. 10_scenarios.sql 다음에 같은 세션에서 실행된다(t 스키마 재사용).
reset role;
insert into auth.users values ('f0000000-0000-4000-8000-000000000006'), ('f1000000-0000-4000-8000-000000000007');
set role service_role;
do $$
declare
  F uuid := 'f0000000-0000-4000-8000-000000000006';
  G uuid := 'f1000000-0000-4000-8000-000000000007';
  gf uuid; gg uuid; a1 uuid; a2 uuid; a3 uuid; x record; dp text;
begin
  gf := public.create_gift(F, false);
  gg := public.create_gift(G, false);
  select asset_id into a1 from public.create_asset(F, gf, 'image/jpeg', 1000);
  select asset_id into a2 from public.create_asset(F, gf, 'image/png', 1000);
  select asset_id into a3 from public.create_asset(F, gf, 'image/webp', 1000);
  dp := 'display/' || gf || '/' || a1 || '.webp';

  -- 처리 시작
  perform t.expect_error(format('select * from public.begin_asset_processing(%L, %L)', G, a1), 'O4404', '처리 시작: 타인 사진 차단');
  perform t.expect_error(format('select * from public.begin_asset_processing(null, %L)', a1), 'O4401', '처리 시작: 사용자 없음 차단');
  select * into x from public.begin_asset_processing(F, a1);
  perform t.ok(x.original_path = 'originals/' || gf || '/' || a1 and x.gift_id = gf and x.declared_mime = 'image/jpeg', '처리 시작: 원본 경로 반환');
  perform t.ok((select state = 'processing' from public.assets where id = a1), '처리 시작: processing 상태');
  perform t.expect_error(format('select * from public.begin_asset_processing(%L, %L)', F, a1), 'O4409', '처리 중 중복 시작 차단');
  update public.assets set processing_started_at = now() - interval '3 minutes' where id = a1;
  perform * from public.begin_asset_processing(F, a1);
  perform t.ok(true, '멈춘 처리(2분 경과) 다시 시작 허용');

  -- 처리 완료
  perform t.expect_error(format('select public.finish_asset_processing(%L, %L, %L, 800, 600, 1000, null)', G, a1, dp), 'O4404', '처리 완료: 타인 기록 차단');
  perform t.expect_error(format('select public.finish_asset_processing(%L, %L, %L, 800, 600, 1000, null)', F, a1, 'display/other.webp'), 'O4422', '처리 완료: 다른 경로 거부');
  perform t.expect_error(format('select public.finish_asset_processing(%L, %L, null, null, null, null, null)', F, a1), 'O4422', '처리 완료: 결과 없음 거부');
  perform public.finish_asset_processing(F, a1, dp, 800, 600, 1000, null);
  perform t.ok((select state = 'ready' and width = 800 and height = 600 and display_path = dp from public.assets where id = a1), '처리 완료: ready');
  perform t.expect_error(format('select public.finish_asset_processing(%L, %L, %L, 800, 600, 1000, null)', F, a1, dp), 'O4409', '처리 완료: 두 번 기록 차단');
  perform t.expect_error(format('select * from public.begin_asset_processing(%L, %L)', F, a1), 'O4409', 'ready 사진 다시 처리 차단');

  -- 거부
  perform * from public.begin_asset_processing(F, a2);
  perform public.finish_asset_processing(F, a2, null, null, null, null, 'unsupported_type');
  perform t.ok((select state = 'rejected' and failure_code = 'unsupported_type' from public.assets where id = a2), '처리 실패: rejected와 실패 코드');
  perform t.expect_error(format('select public.finish_asset_processing(%L, %L, null, null, null, null, %L)', F, a3, 'Bad Code!'), 'O4422', '실패 코드 형식 검사');

  -- 원본 삭제 기록
  perform public.mark_asset_original_deleted(F, a1);
  perform public.mark_asset_original_deleted(F, a1);
  perform t.ok((select original_deleted_at is not null from public.assets where id = a1), '원본 삭제 기록(반복 안전)');
  perform public.mark_asset_original_deleted(G, a3);
  perform t.ok((select original_deleted_at is null from public.assets where id = a3), '원본 삭제 기록: 타인 무시');

  -- 제작자 사진 조회
  perform t.ok((select state = 'ready' and display_path = dp from public.get_owner_asset(F, a1)), '사진 조회: 본인');
  perform t.ok((select count(*) = 0 from public.get_owner_asset(G, a1)), '사진 조회: 타인 차단');
  perform t.ok((select count(*) = 0 from public.get_owner_asset(null, a1)), '사진 조회: 사용자 없음 차단');

  -- 선물 삭제 후
  perform public.delete_gift(F, gf);
  perform t.ok((select count(*) = 0 from public.get_owner_asset(F, a1)), '삭제된 선물 사진 조회 차단');
  perform t.expect_error(format('select * from public.begin_asset_processing(%L, %L)', F, a3), 'O4404', '삭제된 선물 사진 처리 차단');

  -- 요청 제한
  perform public.hit_request_limit('test:ip', 2, 3600);
  perform public.hit_request_limit('test:ip', 2, 3600);
  perform t.expect_error($q$select public.hit_request_limit('test:ip', 2, 3600)$q$, 'O4429', '요청 제한 초과 차단');
  perform public.hit_request_limit('test:other', 2, 3600);
  perform t.ok(true, '요청 제한: 다른 키는 별도');
  insert into public.request_limits values ('test:old', now() - interval '2 days', 5);
  perform public.hit_request_limit('test:other', 5, 3600);
  perform t.ok((select count(*) = 0 from public.request_limits where key = 'test:old'), '요청 제한: 하루 지난 기록 정리');
end $$;
reset role;
set role authenticated;
select t.expect_error($q$select * from public.begin_asset_processing(gen_random_uuid(), gen_random_uuid())$q$, '42501', 'authenticated는 begin_asset_processing 실행 불가');
select t.expect_error($q$select * from public.get_owner_asset(gen_random_uuid(), gen_random_uuid())$q$, '42501', 'authenticated는 get_owner_asset 실행 불가');
select t.expect_error($q$select public.hit_request_limit('x', 1, 1)$q$, '42501', 'authenticated는 hit_request_limit 실행 불가');
select t.expect_error('select * from public.request_limits', '42501', 'authenticated는 request_limits 조회 불가');
reset role;
set role anon;
select t.expect_error($q$select public.finish_asset_processing(gen_random_uuid(), gen_random_uuid(), null, null, null, null, 'x')$q$, '42501', 'anon은 finish_asset_processing 실행 불가');
reset role;
