-- only4u 초기 스키마
--
-- 접근 원칙
-- * 브라우저는 데이터베이스에 직접 접근하지 않는다. anon·authenticated 역할에는 테이블·함수 권한을 주지 않는다.
-- * 모든 읽기·쓰기는 Next.js 서버가 사용자를 확인한 뒤 service_role로 아래 함수를 호출한다.
--   함수는 전달받은 p_owner로 소유권을 다시 확인한다.
-- * RLS는 모든 테이블에서 켜 두고 정책을 만들지 않는다(공개 키가 새도 행이 보이지 않게 하는 이중 장치).
-- * 글자 수(사용자 인지 문자) 검증은 서버(src/lib/draft/validate.ts)가 하고, 여기서는 구조·상태·소유권·사진 준비 상태를 강제한다.
--
-- 오류 코드(SQLSTATE)
--   O4401 인증 필요   O4403 운영자 중지   O4404 없음(타인 소유 포함)   O4409 버전 충돌
--   O4410 만료        O4413 문서 크기 초과 O4422 발행 조건 미충족       O4429 제한 초과

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- 보관 기간: 구글 로그인 30일, 비로그인(익명) 7일
-- ---------------------------------------------------------------------------
create function public.retention_interval(p_is_anonymous boolean)
returns interval
language sql
immutable
set search_path = ''
as $$
  select case when p_is_anonymous then interval '7 days' else interval '30 days' end
$$;

-- ---------------------------------------------------------------------------
-- 테이블
-- ---------------------------------------------------------------------------
create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete restrict,
  status text not null default 'active' check (status in ('active', 'suspended', 'deleted')),
  -- 미발행: 마지막 수정 + 보관 기간. 발행 후: 공개본 만료일과 같다.
  draft_expires_at timestamptz not null,
  first_published_at timestamptz,
  -- 공개본 만료일. 최초 발행 시 고정하며 수정·재발행으로 늘리지 않는다.
  expires_at timestamptz,
  active_publication_id uuid,
  -- 공유 링크 비밀값. 최초 발행 시 32바이트 난수로 만든다. 로그에 남기지 않는다.
  share_token text unique,
  deleted_at timestamptz,
  purged_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gifts_publish_fields check (
    (first_published_at is null and expires_at is null and share_token is null)
    or (first_published_at is not null and expires_at is not null and share_token is not null)
  ),
  constraint gifts_deleted_at check ((status = 'deleted') = (deleted_at is not null))
);
create index gifts_owner_idx on public.gifts (owner_id);

-- 선물당 현재 초안 1개. revision으로 두 탭 저장 충돌을 감지한다.
create table public.drafts (
  gift_id uuid primary key references public.gifts (id) on delete cascade,
  revision integer not null default 1 check (revision >= 1),
  document jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null references public.gifts (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete restrict,
  state text not null default 'uploading' check (state in ('uploading', 'processing', 'ready', 'rejected')),
  declared_mime text not null check (declared_mime in ('image/jpeg', 'image/png', 'image/webp')),
  declared_bytes integer not null check (declared_bytes > 0 and declared_bytes <= 15728640),
  -- 비공개 버킷 'photos' 안의 경로. 수신자에게 직접 넘기지 않는다.
  original_path text not null,
  display_path text,
  width integer,
  height integer,
  display_bytes integer,
  failure_code text,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  original_deleted_at timestamptz,
  constraint assets_ready_fields check (
    state <> 'ready' or (display_path is not null and width > 0 and height > 0)
  )
);
create index assets_gift_idx on public.assets (gift_id);

-- 공개본. 발행 시점 초안의 불변 스냅샷.
create table public.publications (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null references public.gifts (id) on delete cascade,
  sequence integer not null check (sequence >= 1),
  draft_revision integer not null,
  snapshot jsonb not null,
  asset_ids uuid[] not null,
  published_at timestamptz not null default now(),
  -- 재발행으로 교체된 시각. 이후 1시간 동안만 이 버전으로 열람 중인 수신자를 허용한다.
  superseded_at timestamptz,
  unique (gift_id, sequence)
);
create index publications_gift_idx on public.publications (gift_id);

alter table public.gifts
  add constraint gifts_active_publication_fk
  foreign key (active_publication_id) references public.publications (id)
  deferrable initially deferred;

-- 발행 중복 클릭·응답 유실 재시도를 같은 결과로 만든다.
create table public.publish_requests (
  gift_id uuid not null references public.gifts (id) on delete cascade,
  idempotency_key uuid not null,
  draft_revision integer not null,
  publication_id uuid not null references public.publications (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (gift_id, idempotency_key)
);

-- 운영자 중지·해제·삭제 기록. 사진·편지 원문은 남기지 않는다. 선물이 지워져도 기록은 남긴다.
create table public.moderation_log (
  id bigint generated always as identity primary key,
  gift_id uuid not null,
  action text not null check (action in ('suspend', 'unsuspend', 'delete')),
  reason text not null check (char_length(reason) between 1 and 500),
  actor text not null check (char_length(actor) between 1 and 100),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 브라우저 역할 차단 + RLS
-- ---------------------------------------------------------------------------
alter table public.gifts enable row level security;
alter table public.drafts enable row level security;
alter table public.assets enable row level security;
alter table public.publications enable row level security;
alter table public.publish_requests enable row level security;
alter table public.moderation_log enable row level security;

revoke all on public.gifts, public.drafts, public.assets, public.publications,
  public.publish_requests, public.moderation_log from anon, authenticated;
grant all on public.gifts, public.drafts, public.assets, public.publications,
  public.publish_requests, public.moderation_log to service_role;

-- ---------------------------------------------------------------------------
-- 내부 도우미
-- ---------------------------------------------------------------------------
create function public.empty_draft_document()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'schemaVersion', 1,
    'rendererVersion', 'xmas-v1',
    'recipientName', '',
    'senderName', '',
    'photos', '[]'::jsonb,
    'letter', '',
    'giftHint', ''
  )
$$;

-- 소유자의 선물을 잠그고 가져온다. 남의 선물·삭제된 선물은 "없음"으로 응답한다.
create function public.lock_owned_gift(p_owner uuid, p_gift_id uuid)
returns public.gifts
language plpgsql
set search_path = ''
as $$
declare
  g public.gifts;
begin
  if p_owner is null then
    raise exception 'unauthenticated' using errcode = 'O4401';
  end if;
  select * into g from public.gifts
  where id = p_gift_id and owner_id = p_owner and status <> 'deleted'
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'O4404';
  end if;
  return g;
end;
$$;

-- 편집 가능한 상태인지 확인한다(중지·만료 차단).
create function public.assert_editable(g public.gifts)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if g.status = 'suspended' then
    raise exception 'suspended' using errcode = 'O4403';
  end if;
  if g.draft_expires_at <= now() then
    raise exception 'expired' using errcode = 'O4410';
  end if;
end;
$$;

-- 초안 문서의 최소 구조 확인. 전체 구조 검증은 서버가 JSON 스키마로 먼저 한다.
create function public.assert_draft_shape(p_gift_id uuid, p_document jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_photo jsonb;
begin
  if octet_length(p_document::text) > 524288 then
    raise exception 'document_too_large' using errcode = 'O4413';
  end if;
  if jsonb_typeof(p_document) <> 'object'
     or p_document ->> 'schemaVersion' is distinct from '1'
     or p_document ->> 'rendererVersion' is distinct from 'xmas-v1'
     or jsonb_typeof(p_document -> 'recipientName') is distinct from 'string'
     or jsonb_typeof(p_document -> 'senderName') is distinct from 'string'
     or jsonb_typeof(p_document -> 'letter') is distinct from 'string'
     or jsonb_typeof(p_document -> 'giftHint') is distinct from 'string'
     or jsonb_typeof(p_document -> 'photos') is distinct from 'array'
     or jsonb_array_length(p_document -> 'photos') > 6 then
    raise exception 'invalid_document' using errcode = 'O4422';
  end if;

  -- 초안이 가리키는 사진은 모두 이 선물에 올린 사진이어야 한다(타인 사진 ID 참조 차단).
  for v_photo in select * from jsonb_array_elements(p_document -> 'photos') loop
    if jsonb_typeof(v_photo -> 'assetId') is distinct from 'string'
       or (v_photo ->> 'assetId') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or not exists (
         select 1 from public.assets a
         where a.id = (v_photo ->> 'assetId')::uuid and a.gift_id = p_gift_id
       ) then
      raise exception 'invalid_photo_reference' using errcode = 'O4422';
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 제작자 API (서버 전용)
-- ---------------------------------------------------------------------------

-- 새 선물과 빈 초안을 만든다. 비로그인(익명) 제작자는 유효한 선물을 1개만 가질 수 있다.
create function public.create_gift(p_owner uuid, p_owner_is_anonymous boolean)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_owner is null then
    raise exception 'unauthenticated' using errcode = 'O4401';
  end if;

  -- 같은 사용자의 동시 생성 요청을 줄 세운다.
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 0));

  if p_owner_is_anonymous and exists (
    select 1 from public.gifts
    where owner_id = p_owner and status <> 'deleted' and draft_expires_at > now()
  ) then
    raise exception 'anonymous_gift_limit' using errcode = 'O4429';
  end if;

  insert into public.gifts (owner_id, draft_expires_at)
  values (p_owner, now() + public.retention_interval(p_owner_is_anonymous))
  returning id into v_id;

  insert into public.drafts (gift_id, document)
  values (v_id, public.empty_draft_document());

  return v_id;
end;
$$;

-- 초안 저장. 기대 revision이 다르면 덮어쓰지 않고 충돌(O4409)을 낸다.
-- 미발행 초안은 저장할 때 만료일을 다시 계산한다. 발행된 선물의 만료일은 바꾸지 않는다.
create function public.save_draft(
  p_owner uuid,
  p_owner_is_anonymous boolean,
  p_gift_id uuid,
  p_expected_revision integer,
  p_document jsonb
)
returns table (revision integer, draft_expires_at timestamptz)
language plpgsql
set search_path = ''
as $$
declare
  g public.gifts;
  v_revision integer;
  v_current integer;
begin
  g := public.lock_owned_gift(p_owner, p_gift_id);
  perform public.assert_editable(g);
  perform public.assert_draft_shape(p_gift_id, p_document);

  update public.drafts d
  set document = p_document, revision = d.revision + 1, updated_at = now()
  where d.gift_id = p_gift_id and d.revision = p_expected_revision
  returning d.revision into v_revision;

  if v_revision is null then
    select d.revision into v_current from public.drafts d where d.gift_id = p_gift_id;
    raise exception 'conflict' using errcode = 'O4409', detail = 'current_revision=' || v_current;
  end if;

  if g.first_published_at is null then
    update public.gifts
    set draft_expires_at = now() + public.retention_interval(p_owner_is_anonymous), updated_at = now()
    where id = p_gift_id
    returning gifts.draft_expires_at into g.draft_expires_at;
  else
    update public.gifts set updated_at = now() where id = p_gift_id;
  end if;

  return query select v_revision, g.draft_expires_at;
end;
$$;

-- 사진 업로드 자리를 만든다. 실제 업로드 URL은 서버가 Storage에서 발급한다.
-- 처리 중인 원본 합계 60MB, 선물당 하루 업로드 40회로 제한한다.
create function public.create_asset(p_owner uuid, p_gift_id uuid, p_mime text, p_bytes integer)
returns table (asset_id uuid, original_path text)
language plpgsql
set search_path = ''
as $$
declare
  g public.gifts;
  v_id uuid := gen_random_uuid();
  v_path text;
begin
  g := public.lock_owned_gift(p_owner, p_gift_id);
  perform public.assert_editable(g);

  if p_mime not in ('image/jpeg', 'image/png', 'image/webp') then
    raise exception 'unsupported_type' using errcode = 'O4422';
  end if;
  if p_bytes is null or p_bytes <= 0 or p_bytes > 15728640 then
    raise exception 'file_too_large' using errcode = 'O4413';
  end if;
  if (
    select coalesce(sum(a.declared_bytes), 0) from public.assets a
    where a.gift_id = p_gift_id and a.state in ('uploading', 'processing') and a.original_deleted_at is null
  ) + p_bytes > 62914560 then
    raise exception 'upload_total_limit' using errcode = 'O4429';
  end if;
  if (
    select count(*) from public.assets a
    where a.gift_id = p_gift_id and a.created_at > now() - interval '1 day'
  ) >= 40 then
    raise exception 'upload_rate_limit' using errcode = 'O4429';
  end if;

  v_path := 'originals/' || p_gift_id || '/' || v_id;
  insert into public.assets (id, gift_id, owner_id, declared_mime, declared_bytes, original_path)
  values (v_id, p_gift_id, p_owner, p_mime, p_bytes, v_path);

  return query select v_id, v_path;
end;
$$;

-- 발행. 저장된 초안 revision을 그대로 공개본으로 만든다.
-- 같은 멱등 키 재요청은 같은 결과를 돌려주고, 다른 revision에 같은 키를 쓰면 충돌이다.
-- 실패하면 트랜잭션 전체가 취소되어 기존 공개본과 링크가 그대로 유지된다.
create function public.publish_gift(
  p_owner uuid,
  p_owner_is_anonymous boolean,
  p_gift_id uuid,
  p_expected_revision integer,
  p_idempotency_key uuid
)
returns table (publication_id uuid, share_token text, expires_at timestamptz)
language plpgsql
set search_path = ''
as $$
declare
  g public.gifts;
  d public.drafts;
  r public.publish_requests;
  v_asset_ids uuid[];
  v_ready_count integer;
  v_sequence integer;
  v_publication_id uuid;
begin
  g := public.lock_owned_gift(p_owner, p_gift_id);

  select * into r from public.publish_requests pr
  where pr.gift_id = p_gift_id and pr.idempotency_key = p_idempotency_key;
  if found then
    if r.draft_revision <> p_expected_revision then
      raise exception 'idempotency_key_reused' using errcode = 'O4409';
    end if;
    return query select r.publication_id, g.share_token, g.expires_at;
    return;
  end if;

  perform public.assert_editable(g);

  select * into d from public.drafts dr where dr.gift_id = p_gift_id;
  if d.revision <> p_expected_revision then
    raise exception 'conflict' using errcode = 'O4409', detail = 'current_revision=' || d.revision;
  end if;
  perform public.assert_draft_shape(p_gift_id, d.document);

  select coalesce(array_agg((p ->> 'assetId')::uuid order by ord), '{}')
  into v_asset_ids
  from jsonb_array_elements(d.document -> 'photos') with ordinality as t (p, ord);

  if cardinality(v_asset_ids) < 1 or cardinality(v_asset_ids) > 6
     or cardinality(v_asset_ids) <> (select count(distinct x) from unnest(v_asset_ids) x) then
    raise exception 'invalid_photo_count' using errcode = 'O4422';
  end if;

  select count(*) into v_ready_count from public.assets a
  where a.id = any (v_asset_ids) and a.gift_id = p_gift_id and a.state = 'ready';
  if v_ready_count <> cardinality(v_asset_ids) then
    raise exception 'photos_not_ready' using errcode = 'O4422';
  end if;

  select coalesce(max(p.sequence), 0) + 1 into v_sequence
  from public.publications p where p.gift_id = p_gift_id;

  insert into public.publications (gift_id, sequence, draft_revision, snapshot, asset_ids)
  values (p_gift_id, v_sequence, d.revision, d.document, v_asset_ids)
  returning id into v_publication_id;

  update public.publications p set superseded_at = now()
  where p.gift_id = p_gift_id and p.id <> v_publication_id and p.superseded_at is null;

  if g.first_published_at is null then
    g.first_published_at := now();
    g.expires_at := now() + public.retention_interval(p_owner_is_anonymous);
    g.share_token := rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  end if;

  update public.gifts
  set active_publication_id = v_publication_id,
      first_published_at = g.first_published_at,
      expires_at = g.expires_at,
      draft_expires_at = g.expires_at,
      share_token = g.share_token,
      updated_at = now()
  where id = p_gift_id;

  insert into public.publish_requests (gift_id, idempotency_key, draft_revision, publication_id)
  values (p_gift_id, p_idempotency_key, d.revision, v_publication_id);

  return query select v_publication_id, g.share_token, g.expires_at;
end;
$$;

-- 삭제. 즉시 접근을 막고 실제 파일·행 정리는 정리 작업이 24시간 안에 한다. 반복 호출해도 안전하다.
create function public.delete_gift(p_owner uuid, p_gift_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_owner is null then
    raise exception 'unauthenticated' using errcode = 'O4401';
  end if;
  if exists (
    select 1 from public.gifts where id = p_gift_id and owner_id = p_owner and status = 'deleted'
  ) then
    return;
  end if;
  perform public.lock_owned_gift(p_owner, p_gift_id);
  update public.gifts set status = 'deleted', deleted_at = now(), updated_at = now()
  where id = p_gift_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 수신자 API (서버 전용). 링크가 유효하지 않으면 이유와 상관없이 빈 결과를 돌려준다.
-- ---------------------------------------------------------------------------

-- 공개본을 가져온다. p_publication_id를 주면 그 버전에 고정하되,
-- 교체된 지 1시간이 지난 버전은 열지 않는다. 삭제·만료·중지는 버전 고정보다 우선한다.
create function public.recipient_publication(p_token text, p_publication_id uuid default null)
returns table (gift_id uuid, publication_id uuid, snapshot jsonb, expires_at timestamptz)
language sql
stable
set search_path = ''
as $$
  select g.id, p.id, p.snapshot, g.expires_at
  from public.gifts g
  join public.publications p
    on p.gift_id = g.id
   and p.id = coalesce(p_publication_id, g.active_publication_id)
  where p_token is not null
    and g.share_token = p_token
    and g.status = 'active'
    and g.expires_at > now()
    and (p.superseded_at is null or p.superseded_at > now() - interval '1 hour')
$$;

-- 수신 화면 사진의 저장소 경로. 해당 공개본이 참조하는 처리 완료 사진만 돌려준다.
create function public.recipient_media_path(p_token text, p_publication_id uuid, p_asset_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select a.display_path
  from public.recipient_publication(p_token, p_publication_id) rp
  join public.publications p on p.id = rp.publication_id
  join public.assets a on a.id = p_asset_id and a.gift_id = rp.gift_id
  where p_asset_id = any (p.asset_ids)
    and a.state = 'ready'
$$;

-- ---------------------------------------------------------------------------
-- 운영자 조치 (서버 스크립트 전용)
-- ---------------------------------------------------------------------------
create function public.moderate_gift(p_gift_id uuid, p_action text, p_reason text, p_actor text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_action = 'suspend' then
    update public.gifts set status = 'suspended', updated_at = now() where id = p_gift_id and status = 'active';
  elsif p_action = 'unsuspend' then
    update public.gifts set status = 'active', updated_at = now() where id = p_gift_id and status = 'suspended';
  elsif p_action = 'delete' then
    update public.gifts set status = 'deleted', deleted_at = now(), updated_at = now()
    where id = p_gift_id and status <> 'deleted';
  else
    raise exception 'invalid_action' using errcode = 'O4422';
  end if;
  if not found then
    raise exception 'not_found_or_unchanged' using errcode = 'O4404';
  end if;
  insert into public.moderation_log (gift_id, action, reason, actor)
  values (p_gift_id, p_action, p_reason, p_actor);
end;
$$;

-- ---------------------------------------------------------------------------
-- 함수 실행 권한: service_role만
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------------------
-- 비공개 사진 버킷. 브라우저용 Storage 정책은 만들지 않는다(직접 접근 차단).
-- 업로드는 서버가 발급한 서명 업로드 URL로만, 열람은 서버 프록시로만 한다.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 15728640, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
