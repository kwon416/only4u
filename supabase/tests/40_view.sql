-- 수신(W6) 함수 시나리오. 앞 파일과 같은 세션에서 실행된다(t 스키마 재사용).
reset role;
insert into auth.users values ('d0000000-0000-4000-8000-00000000000a');
set role service_role;
do $$
declare
  R uuid := 'd0000000-0000-4000-8000-00000000000a';
  gr uuid; a1 uuid; a2 uuid; rev int; doc jsonb; tok text; pub1 uuid; pub2 uuid; n int;
begin
  gr := public.create_gift(R, false);
  select asset_id into a1 from public.create_asset(R, gr, 'image/jpeg', 1000);
  select asset_id into a2 from public.create_asset(R, gr, 'image/jpeg', 1000);
  perform * from public.begin_asset_processing(R, a1);
  perform public.finish_asset_processing(R, a1, 'display/' || gr || '/' || a1 || '.webp', 800, 600, 1000, null);
  perform * from public.begin_asset_processing(R, a2);
  perform public.finish_asset_processing(R, a2, 'display/' || gr || '/' || a2 || '.webp', 600, 900, 1000, null);

  doc := public.empty_draft_document() || jsonb_build_object(
    'recipientName', '눈사람', 'senderName', '루돌프', 'letter', '합성 편지',
    'photos', jsonb_build_array(jsonb_build_object('id', 'p1', 'assetId', a1, 'caption', '')));
  select s.revision into rev from public.save_draft(R, false, gr, 1, doc) s;
  select p.publication_id, p.share_token into pub1, tok from public.publish_gift(R, false, gr, rev, gen_random_uuid()) p;

  perform t.ok((select count(*) = 1 and bool_and(asset_id = a1 and width = 800 and height = 600)
                from public.recipient_asset_sizes(tok, pub1)), '수신: 공개본 사진 크기');
  perform t.ok((select count(*) = 0 from public.recipient_asset_sizes('wrong-token', pub1)), '수신: 틀린 토큰은 빈 결과');
  perform t.ok((select count(*) = 0 from public.recipient_asset_sizes(tok, gen_random_uuid())), '수신: 다른 공개본 ID는 빈 결과');

  -- 재발행: 새 공개본은 a2만, 이전 공개본은 1시간 동안 a1 유지
  select s.revision into rev from public.save_draft(R, false, gr, rev,
    doc || jsonb_build_object('photos', jsonb_build_array(jsonb_build_object('id', 'p2', 'assetId', a2, 'caption', '')))) s;
  select p.publication_id into pub2 from public.publish_gift(R, false, gr, rev, gen_random_uuid()) p;
  perform t.ok((select count(*) = 1 and bool_and(asset_id = a2) from public.recipient_asset_sizes(tok, pub2)), '수신: 새 공개본 사진만');
  perform t.ok((select count(*) = 1 and bool_and(asset_id = a1) from public.recipient_asset_sizes(tok, pub1)), '수신: 교체 1시간 안 이전 공개본 유지');
  perform t.ok((select publication_id = pub2 from public.recipient_publication(tok)), '수신: 공개본 ID 없이 열면 최신본');
  update public.publications set superseded_at = now() - interval '61 minutes' where id = pub1;
  perform t.ok((select count(*) = 0 from public.recipient_asset_sizes(tok, pub1)), '수신: 교체 1시간 뒤 이전 공개본 차단');
  perform t.ok((select count(*) = 0 from public.recipient_media_path(tok, pub1, a1) x where x is not null), '수신: 교체 1시간 뒤 이전 사진 차단');

  -- 중지·삭제는 고정보다 우선
  update public.gifts set status = 'suspended' where id = gr;
  perform t.ok((select count(*) = 0 from public.recipient_asset_sizes(tok, pub2)), '수신: 중지되면 빈 결과');
  update public.gifts set status = 'active' where id = gr;
  perform public.delete_gift(R, gr);
  select count(*) into n from public.recipient_asset_sizes(tok, pub2);
  perform t.ok(n = 0 and (select count(*) = 0 from public.recipient_publication(tok)), '수신: 삭제되면 빈 결과');
end $$;
reset role;
set role anon;
select t.expect_error($q$select * from public.recipient_asset_sizes('x', gen_random_uuid())$q$, '42501', 'anon은 recipient_asset_sizes 실행 불가');
reset role;
set role authenticated;
select t.expect_error($q$select * from public.recipient_asset_sizes('x', gen_random_uuid())$q$, '42501', 'authenticated는 recipient_asset_sizes 실행 불가');
reset role;
