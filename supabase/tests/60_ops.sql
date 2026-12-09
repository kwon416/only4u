insert into auth.users (id) values ('f1111111-1111-4111-8111-111111111111');
set role service_role;

do $$
declare
  owner_id constant uuid := 'f1111111-1111-4111-8111-111111111111';
  fixture_token constant text := repeat('X', 43);
  gift uuid;
  asset uuid;
  before_bytes bigint := public.photo_storage_usage();
  found_row jsonb;
begin
  gift := public.create_gift(owner_id, false);
  update public.gifts set first_published_at = now(), expires_at = now() + interval '7 days',
    share_token = fixture_token where id = gift;

  select to_jsonb(f) into found_row from public.operator_find_gift(fixture_token) f;
  perform t.ok(found_row ->> 'gift_id' = gift::text and found_row ->> 'status' = 'active'
    and (found_row ->> 'is_published')::boolean and found_row ->> 'expires_at' is not null,
    '운영 조회: 올바른 토큰과 상태·발행 정보');
  perform t.ok((select array_agg(k order by k) = array['expires_at','gift_id','is_published','status']
    from jsonb_object_keys(found_row) k), '운영 조회: 정해진 네 열만 반환');
  perform t.ok(not exists (select 1 from public.operator_find_gift(repeat('Y', 43))), '운영 조회: 틀린 토큰은 빈 결과');
  perform public.moderate_gift(gift, 'suspend', '합성 신고', 'fixture');
  perform t.ok((select f.status = 'suspended' from public.operator_find_gift(fixture_token) f), '운영 조회: 중지된 선물도 해제 대상으로 조회');
  perform public.moderate_gift(gift, 'unsuspend', '합성 해제', 'fixture');

  select asset_id into asset from public.create_asset(owner_id, gift, 'image/png', 3000);
  perform t.ok(public.photo_storage_usage() = before_bytes + 3000, '사용량: 원본 업로드 예약 포함');
  update public.assets set display_bytes = 1200, display_path = 'display/fixture.webp' where id = asset;
  perform t.ok(public.photo_storage_usage() = before_bytes + 4200, '사용량: 원본과 표시용 사진을 합산');
  perform public.mark_originals_deleted(array[asset]);
  perform t.ok(public.photo_storage_usage() = before_bytes + 1200, '사용량: 삭제 표시한 원본은 제외');
  perform public.moderate_gift(gift, 'delete', '합성 삭제', 'fixture');
  perform t.ok(not exists (select 1 from public.operator_find_gift(fixture_token)), '운영 조회: 삭제된 선물은 빈 결과');
  perform t.ok(public.photo_storage_usage() = before_bytes + 1200, '사용량: 삭제만 하고 정리하지 않은 사진은 포함');
  perform t.ok(public.purge_gift(gift), '사용량 검증용 선물 영구 정리');
  perform t.ok(public.photo_storage_usage() = before_bytes, '사용량: 정리된 표시용 사진은 제외');
end $$;

reset role;
set role anon;
select t.expect_error($q$select * from public.operator_find_gift('fixture')$q$, '42501', 'anon은 운영자 선물 조회 불가');
select t.expect_error($q$select public.photo_storage_usage()$q$, '42501', 'anon은 사진 사용량 조회 불가');
reset role;
set role authenticated;
select t.expect_error($q$select * from public.operator_find_gift('fixture')$q$, '42501', 'authenticated는 운영자 선물 조회 불가');
select t.expect_error($q$select public.photo_storage_usage()$q$, '42501', 'authenticated는 사진 사용량 조회 불가');
reset role;
