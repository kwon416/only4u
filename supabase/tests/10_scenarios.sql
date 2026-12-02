-- 마이그레이션의 권한·소유권·충돌·발행·수신·삭제 시나리오. scripts/test-db.sh로 실행한다.
\set ON_ERROR_STOP 1
create schema t;
create function t.expect_error(p_sql text, p_code text, p_label text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FAIL % : expected % but succeeded', p_label, p_code;
exception when others then
  if sqlstate <> p_code then raise exception 'FAIL % : expected % got % (%)', p_label, p_code, sqlstate, sqlerrm; end if;
  raise notice 'PASS %', p_label;
end $$;
create function t.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin if p_cond is distinct from true then raise exception 'FAIL %', p_label; end if; raise notice 'PASS %', p_label; end $$;
grant usage on schema t to anon, authenticated, service_role; grant execute on all functions in schema t to anon, authenticated, service_role;

-- 1. 브라우저 역할 차단
set role authenticated;
select t.expect_error('select * from public.gifts', '42501', 'authenticated는 gifts 조회 불가');
select t.expect_error('select * from public.drafts', '42501', 'authenticated는 drafts 조회 불가');
select t.expect_error($q$select public.create_gift(gen_random_uuid(), false)$q$, '42501', 'authenticated는 create_gift 실행 불가');
select t.expect_error($q$select * from public.recipient_publication('x')$q$, '42501', 'authenticated는 수신 함수 직접 실행 불가');
reset role;
set role anon;
select t.expect_error('select * from public.assets', '42501', 'anon은 assets 조회 불가');
select t.expect_error($q$select public.save_draft(gen_random_uuid(), false, gen_random_uuid(), 1, '{}'::jsonb)$q$, '42501', 'anon은 save_draft 실행 불가');
reset role;

insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000001'), ('bbbbbbbb-0000-4000-8000-000000000002'), ('cccccccc-0000-4000-8000-000000000003');

set role service_role;
do $$
declare
  A uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  B uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  C uuid := 'cccccccc-0000-4000-8000-000000000003';
  ga uuid; gb uuid; gc uuid; a1 uuid; a2 uuid; b1 uuid; c1 uuid;
  rev int; exp timestamptz; doc jsonb;
  pub1 uuid; pub1b uuid; pub2 uuid; tok text; tok2 text; exp1 timestamptz; exp2 timestamptz; x record;
begin
  -- 생성·보관 기간
  ga := public.create_gift(A, false);
  perform t.ok((select draft_expires_at between now() + interval '29 days 23 hours' and now() + interval '30 days 1 hour' from public.gifts where id = ga), '로그인 초안 만료 30일');
  perform t.ok((select revision = 1 and document = public.empty_draft_document() from public.drafts where gift_id = ga), '빈 초안 revision 1');
  gc := public.create_gift(C, true);
  perform t.ok((select draft_expires_at < now() + interval '7 days 1 hour' from public.gifts where id = gc), '비로그인 초안 만료 7일');
  perform t.expect_error(format('select public.create_gift(%L, true)', C), 'O4429', '비로그인 두 번째 선물 차단');
  gb := public.create_gift(B, false);

  -- 타인 접근 차단
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, 1, public.empty_draft_document())', B, ga), 'O4404', '타인 초안 수정 차단');
  perform t.expect_error(format('select * from public.create_asset(%L, %L, %L, 1000)', B, ga, 'image/jpeg'), 'O4404', '타인 선물에 사진 업로드 차단');
  perform t.expect_error(format('select public.delete_gift(%L, %L)', B, ga), 'O4404', '타인 선물 삭제 차단');
  perform t.expect_error(format('select * from public.publish_gift(%L, false, %L, 1, gen_random_uuid())', B, ga), 'O4404', '타인 선물 발행 차단');
  perform t.expect_error(format('select public.create_gift(null, false)'), 'O4401', '사용자 없음 차단');

  -- 사진 업로드 제한
  select asset_id into a1 from public.create_asset(A, ga, 'image/jpeg', 1000);
  select asset_id into a2 from public.create_asset(A, ga, 'image/png', 2000);
  select asset_id into b1 from public.create_asset(B, gb, 'image/jpeg', 1000);
  perform t.ok((select original_path = 'originals/' || ga || '/' || a1 from public.assets where id = a1), '원본 경로 형식');
  perform t.expect_error(format('select * from public.create_asset(%L, %L, %L, 1000)', A, ga, 'image/heic'), 'O4422', 'HEIC 거부');
  perform t.expect_error(format('select * from public.create_asset(%L, %L, %L, 15728641)', A, ga, 'image/jpeg'), 'O4413', '15MB 초과 거부');
  perform * from public.create_asset(A, ga, 'image/jpeg', 15728640);
  perform * from public.create_asset(A, ga, 'image/jpeg', 15728640);
  perform * from public.create_asset(A, ga, 'image/jpeg', 15728640);
  perform t.expect_error(format('select * from public.create_asset(%L, %L, %L, 15728640)', A, ga, 'image/jpeg'), 'O4429', '처리 중 원본 합계 60MB 초과 거부');

  -- 초안 저장·충돌·문서 검사
  doc := jsonb_build_object('schemaVersion',1,'rendererVersion','xmas-v1','recipientName','눈사람','senderName','루돌프',
    'photos', jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'assetId',a1,'caption','')),
    'letter', E'메리 크리스마스 🎄\n고마워요', 'giftHint','');
  select revision into rev from public.save_draft(A, false, ga, 1, doc);
  perform t.ok(rev = 2, '저장 후 revision 2');
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, 1, %L::jsonb)', A, ga, doc), 'O4409', '두 탭 같은 revision 저장 충돌');
  perform t.ok((select document = doc from public.drafts where gift_id = ga), '충돌 후 내용 보존');
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, 2, %L::jsonb)', A, ga,
    jsonb_set(doc, '{photos,0,assetId}', to_jsonb(b1::text))), 'O4422', '타인 사진 ID 참조 차단');
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, 2, %L::jsonb)', A, ga,
    jsonb_set(doc, '{rendererVersion}', '"gift-v1"')), 'O4422', '옛 렌더러 버전 거부');
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, 2, %L::jsonb)', A, ga,
    jsonb_set(doc, '{letter}', to_jsonb(repeat('가', 200000)))), 'O4413', '512KB 초과 문서 거부');
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, 2, %L::jsonb)', A, ga,
    jsonb_set(doc, '{photos}', (select jsonb_agg(doc->'photos'->0) from generate_series(1,7)))), 'O4422', '사진 7장 거부');

  -- 발행 조건
  perform t.expect_error(format('select * from public.publish_gift(%L, false, %L, 2, gen_random_uuid())', A, ga), 'O4422', '사진 처리 전 발행 차단');
  update public.assets set state = 'ready', display_path = 'display/' || ga || '/' || a1 || '.webp', width = 800, height = 600 where id = a1;
  perform t.expect_error(format('select * from public.publish_gift(%L, false, %L, 1, gen_random_uuid())', A, ga), 'O4409', '오래된 revision 발행 차단');
  perform t.ok((select active_publication_id is null and share_token is null from public.gifts where id = ga), '실패한 발행 후 공개 상태 없음');

  select p.publication_id, p.share_token, p.expires_at into pub1, tok, exp1
  from public.publish_gift(A, false, ga, 2, '11111111-1111-4111-8111-111111111111') p;
  perform t.ok(length(tok) = 43 and tok ~ '^[A-Za-z0-9_-]+$', '공유 토큰 43자 base64url');
  perform t.ok(exp1 between now() + interval '29 days 23 hours' and now() + interval '30 days 1 hour', '공개본 만료 30일');
  select p.publication_id into pub1b from public.publish_gift(A, false, ga, 2, '11111111-1111-4111-8111-111111111111') p;
  perform t.ok(pub1b = pub1, '중복 클릭(같은 키) 같은 결과');
  perform t.ok((select count(*) = 1 from public.publications where gift_id = ga), '중복 클릭으로 공개본 1개');

  -- 발행 후 수정·재발행
  select revision, draft_expires_at into rev, exp from public.save_draft(A, false, ga, 2, jsonb_set(doc, '{letter}', '"수정한 편지"'));
  perform t.ok(exp = exp1, '발행 후 저장해도 만료일 그대로');
  perform t.expect_error(format('select * from public.publish_gift(%L, false, %L, %s, %L)', A, ga, rev, '11111111-1111-4111-8111-111111111111'), 'O4409', '다른 revision에 같은 멱등 키 거부');
  perform t.ok((select snapshot->>'letter' = E'메리 크리스마스 🎄\n고마워요' from public.recipient_publication(tok)), '재발행 전 수신자는 이전 공개본');
  select p.publication_id, p.share_token, p.expires_at into pub2, tok2, exp2 from public.publish_gift(A, false, ga, rev, gen_random_uuid()) p;
  perform t.ok(tok2 = tok and exp2 = exp1 and pub2 <> pub1, '재발행: 같은 링크·같은 만료일·새 공개본');
  perform t.ok((select snapshot->>'letter' = '수정한 편지' from public.recipient_publication(tok)), '재발행 후 새 내용');
  perform t.ok((select count(*) = 1 from public.recipient_publication(tok, pub1)), '교체 1시간 이내 이전 버전 고정 허용');
  update public.publications set superseded_at = now() - interval '2 hours' where id = pub1;
  perform t.ok((select count(*) = 0 from public.recipient_publication(tok, pub1)), '교체 1시간 지난 버전 차단');
  update public.assets set state = 'ready', display_path = 'display/b.webp', width = 1, height = 1 where id = b1;
  select revision into rev from public.save_draft(B, false, gb, 1, jsonb_set(doc, '{photos,0,assetId}', to_jsonb(b1::text)));
  perform * from public.publish_gift(B, false, gb, rev, gen_random_uuid());
  perform t.ok((select active_publication_id is not null from public.gifts where id = gb), 'B 선물 발행됨');
  perform t.ok((select count(*) = 0 from public.recipient_publication(tok, (select active_publication_id from public.gifts where id = gb))), '다른 선물 공개본 ID 차단');
  select revision into rev from public.drafts where gift_id = ga;

  -- 수신 미디어
  perform t.ok(public.recipient_media_path(tok, pub2, a1) = 'display/' || ga || '/' || a1 || '.webp', '공개본 사진 경로 제공');
  perform t.ok(public.recipient_media_path(tok, pub2, a2) is null, '공개본에 없는 사진 차단');
  perform t.ok(public.recipient_media_path(tok, pub2, b1) is null, '타인 사진 차단');
  perform t.ok(public.recipient_media_path('wrong-token', pub2, a1) is null, '잘못된 토큰 차단');
  perform t.ok((select count(*) = 0 from public.recipient_publication(null)), 'null 토큰 차단');

  -- 운영자 중지
  perform public.moderate_gift(ga, 'suspend', '테스트 신고', 'tester');
  perform t.ok((select count(*) = 0 from public.recipient_publication(tok)), '중지 시 수신 차단');
  perform t.ok(public.recipient_media_path(tok, pub2, a1) is null, '중지 시 사진 차단');
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, %s, %L::jsonb)', A, ga, rev, doc), 'O4403', '중지 중 수정 차단');
  perform public.moderate_gift(ga, 'unsuspend', '오신고', 'tester');
  perform t.ok((select count(*) = 1 from public.recipient_publication(tok)), '해제 후 수신 복구');
  perform t.ok((select count(*) = 2 from public.moderation_log where gift_id = ga), '운영 기록 2건');

  -- 만료
  update public.gifts set expires_at = now() - interval '1 second', draft_expires_at = now() - interval '1 second' where id = ga;
  perform t.ok((select count(*) = 0 from public.recipient_publication(tok)), '만료 시 수신 차단');
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, %s, %L::jsonb)', A, ga, rev, doc), 'O4410', '만료 후 수정 차단');
  perform t.expect_error(format('select * from public.publish_gift(%L, false, %L, %s, gen_random_uuid())', A, ga, rev), 'O4410', '만료 후 재발행 차단');
  update public.gifts set expires_at = now() + interval '1 day', draft_expires_at = now() + interval '1 day' where id = ga;

  -- 삭제
  perform public.delete_gift(A, ga);
  perform t.ok((select count(*) = 0 from public.recipient_publication(tok)), '삭제 즉시 수신 차단');
  perform t.ok(public.recipient_media_path(tok, pub2, a1) is null, '삭제 즉시 사진 차단');
  perform public.delete_gift(A, ga);
  perform t.ok(true, '삭제 반복 호출 안전');
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, %s, %L::jsonb)', A, ga, rev, doc), 'O4404', '삭제 후 수정 차단');

  -- 비로그인 발행 7일
  select asset_id into c1 from public.create_asset(C, gc, 'image/webp', 500);
  update public.assets set state = 'ready', display_path = 'display/x.webp', width = 1, height = 1 where id = c1;
  select revision into rev from public.save_draft(C, true, gc, 1, jsonb_set(doc, '{photos,0,assetId}', to_jsonb(c1::text)));
  select p.expires_at into exp from public.publish_gift(C, true, gc, rev, gen_random_uuid()) p;
  perform t.ok(exp < now() + interval '7 days 1 hour' and exp > now() + interval '6 days 23 hours', '비로그인 공개본 만료 7일');
end $$;

-- 제작자 읽기 함수
reset role;
insert into auth.users values ('dddddddd-0000-4000-8000-000000000004'), ('eeeeeeee-0000-4000-8000-000000000005');
set role service_role;
do $$
declare
  D uuid := 'dddddddd-0000-4000-8000-000000000004';
  E uuid := 'eeeeeeee-0000-4000-8000-000000000005';
  d1 uuid; d2 uuid; e1 uuid;
begin
  d1 := public.create_gift(D, false);
  d2 := public.create_gift(D, false);
  e1 := public.create_gift(E, false);
  perform public.delete_gift(D, d2);
  perform t.ok((select count(*) = 1 from public.list_gifts(D)), '목록: 삭제된 선물 제외');
  perform t.ok((select bool_and(gift_id <> e1) from public.list_gifts(D)), '목록: 타인 선물 제외');
  perform t.ok((select count(*) = 0 from public.list_gifts(null)), '목록: 사용자 없음이면 빈 결과');
  perform t.ok((select revision = 1 and document = public.empty_draft_document() from public.get_draft(D, d1)), '초안 조회: 본인');
  perform t.ok((select count(*) = 0 from public.get_draft(E, d1)), '초안 조회: 타인 차단');
  perform t.ok((select count(*) = 0 from public.get_draft(D, d2)), '초안 조회: 삭제된 선물 차단');
end $$;
reset role;
set role authenticated;
select t.expect_error($q$select * from public.list_gifts(gen_random_uuid())$q$, '42501', 'authenticated는 list_gifts 실행 불가');
select t.expect_error($q$select * from public.get_draft(gen_random_uuid(), gen_random_uuid())$q$, '42501', 'authenticated는 get_draft 실행 불가');
reset role;
\echo ALL_TESTS_PASSED
