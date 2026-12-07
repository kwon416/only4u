-- 발행·공유(W5) 함수 시나리오. 앞 파일과 같은 세션에서 실행된다(t 스키마 재사용).
reset role;
insert into auth.users values ('e0000000-0000-4000-8000-000000000008'), ('e1000000-0000-4000-8000-000000000009');
set role service_role;
do $$
declare
  P uuid := 'e0000000-0000-4000-8000-000000000008';
  Q uuid := 'e1000000-0000-4000-8000-000000000009';
  gp uuid; a1 uuid; rev int; doc jsonb; x record; tok text; n int;
begin
  gp := public.create_gift(P, false);
  select asset_id into a1 from public.create_asset(P, gp, 'image/jpeg', 1000);
  perform * from public.begin_asset_processing(P, a1);
  perform public.finish_asset_processing(P, a1, 'display/' || gp || '/' || a1 || '.webp', 800, 600, 1000, null);

  -- 발행 전
  perform t.ok((select published_revision is null from public.get_draft(P, gp)), '공유: 발행 전 초안에는 공개 revision 없음');
  perform t.ok((select published_revision is null from public.list_gifts(P) where gift_id = gp), '공유: 발행 전 목록에는 공개 revision 없음');
  perform t.ok((select count(*) = 0 from public.get_share_link(P, gp)), '공유: 발행 전에는 링크 없음');

  doc := public.empty_draft_document() || jsonb_build_object(
    'recipientName', '눈사람', 'senderName', '루돌프', 'letter', '합성 편지',
    'photos', jsonb_build_array(jsonb_build_object('id', 'p1', 'assetId', a1, 'caption', '')));
  select s.revision into rev from public.save_draft(P, false, gp, 1, doc) s;
  select p.share_token into tok from public.publish_gift(P, false, gp, rev, gen_random_uuid()) p;

  -- 발행 후
  select * into x from public.get_share_link(P, gp);
  perform t.ok(x.share_token = tok and x.published_revision = rev and x.draft_revision = rev, '공유: 발행 후 링크와 revision');
  perform t.ok((select published_revision = rev from public.get_draft(P, gp)), '공유: 초안에 공개 revision');
  perform t.ok((select count(*) = 0 from public.get_share_link(Q, gp)), '공유: 타인은 링크 조회 불가');
  perform t.ok((select count(*) = 0 from public.list_gifts(Q) where gift_id = gp), '공유: 타인 목록에 없음');

  -- 발행 뒤 고친 내용
  select s.revision into rev from public.save_draft(P, false, gp, rev, doc || '{"letter":"고친 편지"}'::jsonb) s;
  select * into x from public.get_share_link(P, gp);
  perform t.ok(x.draft_revision = rev and x.published_revision = rev - 1, '공유: 고친 뒤 초안 revision이 공개본보다 앞섬');

  -- 중지·만료·삭제 후에는 링크를 돌려주지 않는다
  update public.gifts set status = 'suspended' where id = gp;
  perform t.ok((select count(*) = 0 from public.get_share_link(P, gp)), '공유: 중지되면 링크 없음');
  update public.gifts set status = 'active' where id = gp;
  update public.gifts set expires_at = now() - interval '1 minute', draft_expires_at = now() - interval '1 minute' where id = gp;
  perform t.ok((select count(*) = 0 from public.get_share_link(P, gp)), '공유: 만료되면 링크 없음');
  perform t.ok((select is_expired from public.list_gifts(P) where gift_id = gp), '공유: 만료는 목록에 표시');
  perform public.delete_gift(P, gp);
  perform t.ok((select count(*) = 0 from public.get_share_link(P, gp)), '공유: 삭제되면 링크 없음');
  select count(*) into n from public.list_gifts(P);
  perform t.ok(n = 0, '공유: 삭제한 선물은 목록에서 빠짐');
end $$;
reset role;
set role authenticated;
select t.expect_error($q$select * from public.get_share_link(gen_random_uuid(), gen_random_uuid())$q$, '42501', 'authenticated는 get_share_link 실행 불가');
select t.expect_error($q$select * from public.list_gifts(gen_random_uuid())$q$, '42501', 'authenticated는 list_gifts 실행 불가');
reset role;
set role anon;
select t.expect_error($q$select * from public.get_draft(gen_random_uuid(), gen_random_uuid())$q$, '42501', 'anon은 get_draft 실행 불가');
reset role;
