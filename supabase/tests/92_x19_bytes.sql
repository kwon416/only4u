-- X19: 예약 크기와 실측 크기를 다르게 주어 저장·발행·재진입 기준을 확인한다.
reset role;
begin;
insert into auth.users (id, is_anonymous) values ('a9200000-0000-4000-8000-000000000001', false);
set role anon;
select t.expect_error('select public.finish_measured_asset(null,null,null,1,1,1,1)', '42501', 'X19: anon 실측 기록 금지');
reset role;
set role authenticated;
select t.expect_error('select public.finish_measured_asset(null,null,null,1,1,1,1)', '42501', 'X19: authenticated 실측 기록 금지');
reset role;
set role service_role;
do $$
declare
  u constant uuid := 'a9200000-0000-4000-8000-000000000001';
  g uuid := public.create_gift(u, false);
  a uuid;
  actual integer;
  photos jsonb := '[]';
  doc jsonb := public.empty_draft_document() || '{"recipientName":"눈","senderName":"달","letter":"합성 편지"}'::jsonb;
  rev integer;
  expiry timestamptz;
begin
  -- 처음 네 장은 작게 신고하고 다섯 번째는 크게 신고한다.
  for i in 1..5 loop
    actual := case when i <= 4 then 15728640 else 1 end;
    select asset_id into a from public.create_asset(u, g, 'image/png', case when i <= 4 then 1 else 15728640 end);
    perform * from public.begin_asset_processing(u, a);
    if i = 1 then
      perform t.expect_error(format('select public.finish_measured_asset(%L,%L,%L,80,60,100,15728641)', u,a,'display/'||g||'/'||a||'.webp'),
        'O4413', 'X19: 장당 실측 15MiB 초과 거부');
    end if;
    perform public.finish_measured_asset(u,a,'display/'||g||'/'||a||'.webp',80,60,100,actual);
    perform t.ok((select bytes = actual from public.get_owner_asset(u,a)), 'X19: 재조회 실측 바이트 ' || i);
    photos := photos || jsonb_build_array(jsonb_build_object('id','p'||i,'assetId',a,'caption',''));
  end loop;

  doc := jsonb_set(doc, '{photos}', photos - 4);
  select revision into rev from public.save_draft(u,false,g,1,doc);
  perform t.ok(rev = 2, 'X19: 실측 60MiB 저장');
  select expires_at into expiry from public.publish_gift(u,false,g,rev,gen_random_uuid());
  perform t.ok(expiry is not null, 'X19: 실측 60MiB 발행');

  select asset_id into a from public.create_asset(u,g,'image/png',1);
  perform t.expect_error(format('select * from public.save_draft(%L,false,%L,%s,%L)',u,g,rev,
    jsonb_set(doc, '{photos}', (photos - 3) || jsonb_build_array(jsonb_build_object('id','pending','assetId',a,'caption','')))),
    'O4422', 'X19: 실측 전 사진의 작은 신고값으로 저장 한도를 우회할 수 없음');

  doc := jsonb_set(doc, '{photos}', photos);
  perform t.expect_error(format('select * from public.save_draft(%L,false,%L,%s,%L)',u,g,rev,doc),
    'O4422', 'X19: 신고 합계는 작아도 실측 60MiB + 1 저장 거부');
  perform t.ok((select revision = rev and jsonb_array_length(document->'photos') = 4 from public.drafts where gift_id = g),
    'X19: 거부 시 이전 초안 유지');
  -- X19 전 이미 저장된 초과 초안도 재발행할 수 없다.
  update public.drafts set document = doc where gift_id = g;
  perform t.expect_error(format('select * from public.publish_gift(%L,false,%L,%s,gen_random_uuid())',u,g,rev),
    'O4422', 'X19: 실측 60MiB + 1 발행 거부');

  doc := jsonb_set(doc, '{photos}', photos - 3);
  select revision into rev from public.save_draft(u,false,g,rev,doc);
  perform t.ok((select expires_at = expiry from public.publish_gift(u,false,g,rev,gen_random_uuid())),
    'X19: 큰 사진을 작은 사진으로 교체 후 저장·재발행, 만료일 유지');
  doc := jsonb_set(doc, '{photos}', (photos - 3) - 2);
  select revision into rev from public.save_draft(u,false,g,rev,doc);
  perform t.ok((select count(*) = 1 from public.publish_gift(u,false,g,rev,gen_random_uuid())),
    'X19: 사진 삭제 후 남은 사진만 합산');
end;
$$;
reset role;
rollback;
