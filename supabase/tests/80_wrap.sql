-- 선물 포장(wrap)·사진 12장·공개본 사진 목록
insert into auth.users (id, is_anonymous) values
  ('a8000000-0000-4000-8000-000000000001', false),
  ('a8000000-0000-4000-8000-000000000002', false);

set role authenticated;
select t.expect_error($q$select public.get_published_asset_ids(gen_random_uuid(), gen_random_uuid())$q$, '42501', 'authenticated는 get_published_asset_ids 실행 불가');
reset role;
set role anon;
select t.expect_error($q$select public.get_published_asset_ids(gen_random_uuid(), gen_random_uuid())$q$, '42501', 'anon은 get_published_asset_ids 실행 불가');
reset role;

set role service_role;
do $$
declare
  owner constant uuid := 'a8000000-0000-4000-8000-000000000001';
  stranger constant uuid := 'a8000000-0000-4000-8000-000000000002';
  gid uuid;
  ids uuid[] := '{}';
  aid uuid;
  photos jsonb := '[]';
  doc jsonb;
  rev integer;
begin
  gid := public.create_gift(owner, false);
  for i in 1..13 loop
    select asset_id into aid from public.create_asset(owner, gid, 'image/png', 1000);
    update public.assets set state = 'ready', display_path = 'display/' || gid || '/' || aid || '.webp', width = 10, height = 10 where id = aid;
    ids := ids || aid;
    photos := photos || jsonb_build_object('id', gen_random_uuid(), 'assetId', aid, 'caption', '');
  end loop;
  doc := jsonb_build_object('schemaVersion', 1, 'rendererVersion', 'xmas-v1', 'recipientName', '눈', 'senderName', '별',
    'letter', '편지', 'giftHint', '', 'photos', photos - 12);

  -- wrap 없는 기존 문서
  select revision into rev from public.save_draft(owner, false, gid, 1, doc);
  perform t.ok(rev = 2, '포장: wrap 없는 문서 저장');
  select revision into rev from public.save_draft(owner, false, gid, rev, doc || '{"wrap":"red-ribbon"}');
  perform t.ok(rev = 3, '포장: red-ribbon 저장');
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, %s, %L::jsonb)', owner, gid, rev, doc || '{"wrap":"pink"}'),
    'O4422', '포장: 모르는 값 거부');
  perform t.expect_error(format('select * from public.save_draft(%L, false, %L, %s, %L::jsonb)', owner, gid, rev, doc || jsonb_build_object('photos', photos)),
    'O4422', '사진: 13장 저장 거부');

  perform t.ok(public.get_published_asset_ids(owner, gid) = '{}'::uuid[], '공개본 사진: 발행 전 빈 배열');
  perform public.publish_gift(owner, false, gid, rev, gen_random_uuid());
  perform t.ok(public.get_published_asset_ids(owner, gid) = ids[1:12], '사진: 12장 발행, 공개본 사진 목록이 순서대로 같음');
  perform t.ok((select snapshot ->> 'wrap' from public.publications where gift_id = gid) = 'red-ribbon', '포장: 공개본에 wrap 유지');
  perform t.ok(public.get_published_asset_ids(stranger, gid) is null, '공개본 사진: 다른 사람은 null');
  perform t.ok(public.get_published_asset_ids(null, gid) is null, '공개본 사진: 로그인 없으면 null');
end $$;
reset role;
