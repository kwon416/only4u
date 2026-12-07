-- 정리 작업(W7) 함수 시나리오. 앞 파일과 같은 세션에서 실행된다(t 스키마 재사용).
reset role;
insert into auth.users values ('c0000000-0000-4000-8000-00000000000b'), ('c1000000-0000-4000-8000-00000000000c');
set role service_role;
do $$
declare
  K uuid := 'c0000000-0000-4000-8000-00000000000b';
  L uuid := 'c1000000-0000-4000-8000-00000000000c';
  gk uuid; gl uuid; gx uuid;
  a1 uuid; a2 uuid; a3 uuid; a4 uuid; a5 uuid; a6 uuid;
  rev int; doc jsonb; pub1 uuid; pub2 uuid; n int; ids uuid[];
begin
  -- 앞 시나리오가 남긴 삭제·만료 선물부터 비운다(이 파일의 개수 확인을 위해).
  for gx in select gift_id from public.cleanup_due_gifts(1000) loop perform public.purge_gift(gx); end loop;

  gk := public.create_gift(K, false);
  select asset_id into a1 from public.create_asset(K, gk, 'image/jpeg', 1000);  -- 공개본·초안에서 사용
  select asset_id into a2 from public.create_asset(K, gk, 'image/jpeg', 1000);  -- 첫 공개본에만 사용 → 재발행 뒤 정리
  select asset_id into a3 from public.create_asset(K, gk, 'image/jpeg', 1000);  -- 끝나지 않은 업로드
  select asset_id into a4 from public.create_asset(K, gk, 'image/jpeg', 1000);  -- 거부된 사진
  select asset_id into a5 from public.create_asset(K, gk, 'image/jpeg', 1000);  -- 초안에서 빠진 사진(방금 올림)
  foreach gx in array array[a1, a2, a5] loop
    perform * from public.begin_asset_processing(K, gx);
    perform public.finish_asset_processing(K, gx, 'display/' || gk || '/' || gx || '.webp', 800, 600, 1000, null);
  end loop;
  perform public.mark_asset_original_deleted(K, a1);
  perform public.mark_asset_original_deleted(K, a5);
  perform * from public.begin_asset_processing(K, a4);
  perform public.finish_asset_processing(K, a4, null, null, null, null, 'decode_failed');

  doc := public.empty_draft_document() || jsonb_build_object(
    'recipientName', '눈사람', 'senderName', '루돌프', 'letter', '합성 편지',
    'photos', jsonb_build_array(jsonb_build_object('id', 'p1', 'assetId', a1, 'caption', ''),
                                jsonb_build_object('id', 'p2', 'assetId', a2, 'caption', '')));
  select s.revision into rev from public.save_draft(K, false, gk, 1, doc) s;
  select p.publication_id into pub1 from public.publish_gift(K, false, gk, rev, gen_random_uuid()) p;
  select s.revision into rev from public.save_draft(K, false, gk, rev,
    doc || jsonb_build_object('photos', jsonb_build_array(jsonb_build_object('id', 'p1', 'assetId', a1, 'caption', '')))) s;
  select p.publication_id into pub2 from public.publish_gift(K, false, gk, rev, gen_random_uuid()) p;

  -- 방금 만든 것은 아무것도 정리하지 않는다
  perform t.ok(public.cleanup_superseded_publications() = 0, '정리: 교체 1시간 안 공개본 유지');
  perform t.ok((select count(*) = 0 from public.cleanup_unused_assets(100)), '정리: 막 올린 사진은 정리 대상 아님');
  perform t.ok((select count(*) = 0 from public.cleanup_due_gifts(100)), '정리: 활성 선물은 정리 대상 아님');
  perform t.ok(public.asset_in_use(gk, a2), '정리: 교체 1시간 안 이전 공개본 사진은 사용 중');

  -- 시간이 지난 상태로 만든다
  update public.publications set superseded_at = now() - interval '2 hours' where id = pub1;
  update public.assets set created_at = now() - interval '2 days' where id in (a1, a2, a3, a4, a5);
  update public.assets set processed_at = now() - interval '2 days' where id in (a2, a4);

  perform t.ok(public.cleanup_superseded_publications() = 1, '정리: 교체 1시간 지난 공개본 삭제');
  perform t.ok((select count(*) = 1 from public.publications where gift_id = gk and id = pub2), '정리: 현재 공개본 유지');
  perform t.ok((select active_publication_id = pub2 from public.gifts where id = gk), '정리: 현재 공개본 연결 유지');

  select array_agg(asset_id order by asset_id) into ids from public.cleanup_unused_assets(100);
  perform t.ok(ids @> array[a2, a3, a4, a5] and not (a1 = any (ids)) and cardinality(ids) = 4, '정리: 쓰지 않는 사진 4장(이전 공개본·미완료·거부·초안에서 빠짐)');
  perform t.ok((select paths = array['originals/' || gk || '/' || a2, 'display/' || gk || '/' || a2 || '.webp'] from public.cleanup_unused_assets(100) where asset_id = a2), '정리: 원본·표시용 경로를 함께 돌려줌');
  perform t.ok((select paths = array['originals/' || gk || '/' || a3] from public.cleanup_unused_assets(100) where asset_id = a3), '정리: 미완료 업로드는 원본 경로만');
  perform t.ok((select count(*) = 2 from public.cleanup_unused_assets(2)), '정리: 개수 제한');

  -- 목록을 만든 뒤 다시 쓰이게 된 사진은 행을 지우지 않는다
  select s.revision into rev from public.save_draft(K, false, gk, rev,
    doc || jsonb_build_object('photos', jsonb_build_array(jsonb_build_object('id', 'p1', 'assetId', a1, 'caption', ''),
                                                          jsonb_build_object('id', 'p5', 'assetId', a5, 'caption', '')))) s;
  perform t.ok((select array_agg(asset_id order by asset_id) = (select array_agg(x order by x) from unnest(array[a2, a3, a4]) x) from public.delete_unused_assets(array[a2, a3, a4, a5])), '정리: 다시 쓰이게 된 사진은 남기고 지운 3장 ID만 반환');
  perform t.ok((select count(*) = 2 from public.assets where gift_id = gk), '정리: 사용 중 사진 2장 남음');
  select s.revision into rev from public.save_draft(K, false, gk, rev, doc || jsonb_build_object('photos', jsonb_build_array(jsonb_build_object('id', 'p1', 'assetId', a1, 'caption', '')))) s;

  -- 남은 원본
  select asset_id into a6 from public.create_asset(K, gk, 'image/png', 1000);
  perform * from public.begin_asset_processing(K, a6);
  perform public.finish_asset_processing(K, a6, 'display/' || gk || '/' || a6 || '.webp', 800, 600, 1000, null);
  perform t.ok((select count(*) = 0 from public.cleanup_leftover_originals(100) where asset_id = a6), '정리: 방금 처리한 원본은 대상 아님');
  update public.assets set processed_at = now() - interval '1 hour' where id = a6;
  perform t.ok((select original_path = 'originals/' || gk || '/' || a6 from public.cleanup_leftover_originals(100) where asset_id = a6), '정리: 원본 삭제 기록 없는 사진');
  perform t.ok((select count(*) = 0 from public.cleanup_leftover_originals(100) where asset_id = a1), '정리: 원본 지운 사진은 대상 아님');
  perform t.ok(public.mark_originals_deleted(array[a6]) = 1 and public.mark_originals_deleted(array[a6]) = 0, '정리: 원본 삭제 기록(반복 안전)');

  -- 삭제·만료 선물 영구 삭제
  perform t.ok((select count(*) = 0 from public.cleanup_due_gifts(100)), '정리: 활성 선물은 아직 대상 아님');
  perform public.delete_gift(K, gk);
  perform t.ok((select array_agg(gift_id) = array[gk] from public.cleanup_due_gifts(100)), '정리: 삭제한 선물이 대상');
  perform t.ok((select count(*) = 0 from public.cleanup_unused_assets(100) u join public.assets a on a.id = u.asset_id where a.gift_id = gk), '정리: 삭제된 선물 사진은 선물 단위로 정리');
  perform t.ok(public.purge_gift(gk), '정리: 선물 행 영구 삭제');
  perform t.ok((select count(*) = 0 from public.drafts where gift_id = gk)
           and (select count(*) = 0 from public.assets where gift_id = gk)
           and (select count(*) = 0 from public.publications where gift_id = gk)
           and (select count(*) = 0 from public.publish_requests where gift_id = gk), '정리: 초안·사진·공개본·발행 요청 함께 삭제');
  perform t.ok(not public.purge_gift(gk), '정리: 다시 지워도 안전');

  gl := public.create_gift(L, true);
  perform t.ok(not public.purge_gift(gl), '정리: 활성 선물은 영구 삭제 거부');
  update public.gifts set draft_expires_at = now() - interval '1 minute' where id = gl;
  perform t.ok((select count(*) = 1 from public.cleanup_due_gifts(100) where gift_id = gl), '정리: 만료된 미발행 초안이 대상');
  perform t.ok((select array_agg(owner_id) = array[L] from public.owners_with_gifts(array[K, L])), '정리: 선물 남은 사용자만 표시');
  perform t.ok(public.purge_gift(gl), '정리: 만료 선물 영구 삭제');
  perform t.ok((select count(*) = 0 from public.owners_with_gifts(array[K, L])), '정리: 선물 없는 사용자는 정리 가능');
end $$;
reset role;
set role authenticated;
select t.expect_error($q$select public.purge_gift(gen_random_uuid())$q$, '42501', 'authenticated는 purge_gift 실행 불가');
select t.expect_error($q$select * from public.cleanup_due_gifts(1)$q$, '42501', 'authenticated는 cleanup_due_gifts 실행 불가');
reset role;
set role anon;
select t.expect_error($q$select public.delete_unused_assets(array[gen_random_uuid()])$q$, '42501', 'anon은 delete_unused_assets 실행 불가');
select t.expect_error($q$select * from public.owners_with_gifts(array[gen_random_uuid()])$q$, '42501', 'anon은 owners_with_gifts 실행 불가');
reset role;
