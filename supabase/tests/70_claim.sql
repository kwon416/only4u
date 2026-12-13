-- 로그인 없이 만든 선물을 구글 계정으로 옮기기
insert into auth.users (id, is_anonymous) values
  ('a7000000-0000-4000-8000-000000000001', true),
  ('a7000000-0000-4000-8000-000000000002', false),
  ('a7000000-0000-4000-8000-000000000003', true);

set role authenticated;
select t.expect_error($q$select public.create_owner_claim(gen_random_uuid(), repeat('a', 64))$q$, '42501', 'authenticated는 create_owner_claim 실행 불가');
select t.expect_error($q$select public.claim_anonymous_gifts(repeat('a', 64), gen_random_uuid())$q$, '42501', 'authenticated는 claim_anonymous_gifts 실행 불가');
select t.expect_error('select * from public.owner_claims', '42501', 'authenticated는 owner_claims 조회 불가');
reset role;
set role anon;
select t.expect_error($q$select public.claim_anonymous_gifts(repeat('a', 64), gen_random_uuid())$q$, '42501', 'anon은 claim_anonymous_gifts 실행 불가');
reset role;

set role service_role;
do $$
declare
  anon constant uuid := 'a7000000-0000-4000-8000-000000000001';
  google constant uuid := 'a7000000-0000-4000-8000-000000000002';
  other_anon constant uuid := 'a7000000-0000-4000-8000-000000000003';
  h1 constant text := repeat('1', 64);
  h2 constant text := repeat('2', 64);
  h3 constant text := repeat('3', 64);
  published uuid;
  draft_gift uuid;
  old_deleted uuid;
  asset uuid;
  g record;
begin
  perform t.expect_error(format('select public.create_owner_claim(%L, %L)', google, h1), 'O4422', '이전 토큰: 구글 계정은 만들 수 없음');

  -- 익명 사용자의 발행된 선물(7일) + 삭제된 선물
  old_deleted := public.create_gift(anon, true);
  update public.gifts set status = 'deleted', deleted_at = now() where id = old_deleted;
  published := public.create_gift(anon, true);
  select asset_id into asset from public.create_asset(anon, published, 'image/png', 1000);
  update public.gifts set first_published_at = now() - interval '2 days', expires_at = now() + interval '5 days',
    draft_expires_at = now() + interval '5 days', share_token = repeat('Q', 43) where id = published;

  perform public.create_owner_claim(anon, h1);
  perform t.expect_error(format('select public.claim_anonymous_gifts(%L, %L)', h2, google), 'O4404', '이전: 없는 토큰은 거부');
  perform t.expect_error(format('select public.claim_anonymous_gifts(%L, %L)', h1, other_anon), 'O4422', '이전: 익명 사용자에게는 옮기지 않음');
  perform t.ok(exists (select 1 from public.owner_claims where token_hash = h1), '이전: 실패한 시도는 토큰을 남김(다시 시도 가능)');

  perform public.create_owner_claim(anon, h1);
  perform t.ok(public.claim_anonymous_gifts(h1, google) = 1, '이전: 유효한 선물 1개를 옮김');
  select * into g from public.gifts where id = published;
  perform t.ok(g.owner_id = google, '이전: 소유자가 구글 계정으로 바뀜');
  perform t.ok(g.share_token = repeat('Q', 43), '이전: 링크는 그대로');
  perform t.ok(abs(extract(epoch from g.expires_at - (g.first_published_at + interval '30 days'))) < 1,
    '이전: 공개본 만료일이 최초 발행 후 30일로 늘어남');
  perform t.ok(g.draft_expires_at = g.expires_at, '이전: 발행본의 초안 만료일은 공개본과 같음');
  perform t.ok((select owner_id from public.assets where id = asset) = google, '이전: 사진 소유자도 옮김');
  perform t.ok((select owner_id from public.gifts where id = old_deleted) = anon, '이전: 삭제된 선물은 옮기지 않음');
  perform t.ok(exists (select 1 from public.get_draft(google, published)), '이전 후: 새 소유자가 조회 가능');
  perform t.ok(not exists (select 1 from public.get_draft(anon, published)), '이전 후: 익명 사용자는 조회 불가');
  perform t.expect_error(format('select public.claim_anonymous_gifts(%L, %L)', h1, google), 'O4404', '이전: 같은 토큰은 다시 쓸 수 없음');

  -- 미발행 초안: 마지막 수정 후 30일
  draft_gift := public.create_gift(other_anon, true);
  perform public.create_owner_claim(other_anon, h3);
  update public.owner_claims set expires_at = now() - interval '1 second' where token_hash = h3;
  perform t.expect_error(format('select public.claim_anonymous_gifts(%L, %L)', h3, google), 'O4404', '이전: 만료된 토큰은 거부');
  perform public.create_owner_claim(other_anon, h3);
  perform t.ok(public.claim_anonymous_gifts(h3, google) = 1, '이전: 미발행 초안도 옮김');
  select * into g from public.gifts where id = draft_gift;
  perform t.ok(g.expires_at is null and abs(extract(epoch from g.draft_expires_at - (g.updated_at + interval '30 days'))) < 1,
    '이전: 초안 만료일은 마지막 수정 후 30일');
end $$;
reset role;
