-- 사진 처리(W4) 함수 (서버 전용)
--
-- 흐름: create_asset(업로드 자리) → 브라우저가 서명 URL로 원본 업로드 → begin_asset_processing
--       → 서버가 원본 검사·재인코딩 → finish_asset_processing(ready/rejected) → 원본 삭제 → mark_asset_original_deleted
-- 처리에 실패한 사진은 다시 처리하지 않는다. 재시도는 새 업로드 자리를 만들어 다시 올린다.

alter table public.assets add column processing_started_at timestamptz;

-- 처리 시작. uploading → processing. 처리 중 멈춘 지 2분이 지난 사진은 다시 시작할 수 있다.
-- 이미 처리 중이거나 끝난 사진은 충돌(O4409)로 알린다.
create function public.begin_asset_processing(p_owner uuid, p_asset_id uuid)
returns table (gift_id uuid, original_path text, declared_mime text)
language plpgsql
set search_path = ''
as $$
declare
  a public.assets;
  g public.gifts;
begin
  if p_owner is null then
    raise exception 'unauthenticated' using errcode = 'O4401';
  end if;
  select * into a from public.assets where id = p_asset_id and owner_id = p_owner;
  if not found then
    raise exception 'not_found' using errcode = 'O4404';
  end if;
  g := public.lock_owned_gift(p_owner, a.gift_id);
  perform public.assert_editable(g);

  select * into a from public.assets where id = p_asset_id for update;
  if a.original_deleted_at is not null
     or not (a.state = 'uploading'
             or (a.state = 'processing' and a.processing_started_at < now() - interval '2 minutes')) then
    raise exception 'asset_not_pending' using errcode = 'O4409', detail = 'state=' || a.state;
  end if;

  update public.assets set state = 'processing', processing_started_at = now() where id = p_asset_id;
  return query select a.gift_id, a.original_path, a.declared_mime;
end;
$$;

-- 처리 결과 기록. processing 상태에서만 바꾼다. 선물이 그 사이 삭제됐으면 O4404.
create function public.finish_asset_processing(
  p_owner uuid,
  p_asset_id uuid,
  p_display_path text,
  p_width integer,
  p_height integer,
  p_display_bytes integer,
  p_failure_code text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  a public.assets;
begin
  if p_owner is null then
    raise exception 'unauthenticated' using errcode = 'O4401';
  end if;
  select * into a from public.assets where id = p_asset_id and owner_id = p_owner;
  if not found then
    raise exception 'not_found' using errcode = 'O4404';
  end if;
  perform public.lock_owned_gift(p_owner, a.gift_id);

  if (p_failure_code is null) = (p_display_path is null) then
    raise exception 'invalid_result' using errcode = 'O4422';
  end if;
  if p_failure_code is not null and p_failure_code !~ '^[a-z_]{1,40}$' then
    raise exception 'invalid_failure_code' using errcode = 'O4422';
  end if;
  if p_display_path is not null
     and p_display_path <> 'display/' || a.gift_id || '/' || a.id || '.webp' then
    raise exception 'invalid_display_path' using errcode = 'O4422';
  end if;

  update public.assets
  set state = case when p_failure_code is null then 'ready' else 'rejected' end,
      display_path = p_display_path,
      width = p_width,
      height = p_height,
      display_bytes = p_display_bytes,
      failure_code = p_failure_code,
      processed_at = now()
  where id = p_asset_id and state = 'processing';
  if not found then
    raise exception 'asset_not_processing' using errcode = 'O4409';
  end if;
end;
$$;

-- 원본 파일을 Storage에서 지운 뒤 기록한다. 반복 호출해도 안전하다.
create function public.mark_asset_original_deleted(p_owner uuid, p_asset_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public.assets
  set original_deleted_at = coalesce(original_deleted_at, now())
  where id = p_asset_id and owner_id = p_owner
$$;

-- 제작자 본인의 사진 상태(편집기 미리보기·상태 확인용). 삭제된 선물의 사진은 돌려주지 않는다.
create function public.get_owner_asset(p_owner uuid, p_asset_id uuid)
returns table (
  asset_id uuid,
  gift_id uuid,
  state text,
  display_path text,
  width integer,
  height integer,
  failure_code text
)
language sql
stable
set search_path = ''
as $$
  select a.id, a.gift_id, a.state, a.display_path, a.width, a.height, a.failure_code
  from public.assets a
  join public.gifts g on g.id = a.gift_id
  where p_owner is not null and a.id = p_asset_id and a.owner_id = p_owner
    and g.owner_id = p_owner and g.status <> 'deleted'
$$;

-- ---------------------------------------------------------------------------
-- IP 기준 요청 제한. 키에는 원래 IP가 아니라 서버가 만든 HMAC 값을 넣는다.
-- 고정 창(window) 방식. 하루 지난 창은 호출 때 조금씩 지운다.
-- ---------------------------------------------------------------------------
create table public.request_limits (
  key text not null check (char_length(key) between 1 and 200),
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);
create index request_limits_window_idx on public.request_limits (window_start);
alter table public.request_limits enable row level security;
revoke all on public.request_limits from anon, authenticated;
grant all on public.request_limits to service_role;

create function public.hit_request_limit(p_key text, p_limit integer, p_window_seconds integer)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_window timestamptz;
  v_hits integer;
begin
  if p_key is null or p_limit < 1 or p_window_seconds < 1 then
    raise exception 'invalid_limit' using errcode = 'O4422';
  end if;
  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.request_limits as r (key, window_start, hits)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;

  delete from public.request_limits
  where ctid in (select ctid from public.request_limits where window_start < now() - interval '1 day' limit 100);

  if v_hits > p_limit then
    raise exception 'rate_limited' using errcode = 'O4429';
  end if;
end;
$$;

revoke execute on function
  public.begin_asset_processing(uuid, uuid),
  public.finish_asset_processing(uuid, uuid, text, integer, integer, integer, text),
  public.mark_asset_original_deleted(uuid, uuid),
  public.get_owner_asset(uuid, uuid),
  public.hit_request_limit(text, integer, integer)
from public, anon, authenticated;
grant execute on function
  public.begin_asset_processing(uuid, uuid),
  public.finish_asset_processing(uuid, uuid, text, integer, integer, integer, text),
  public.mark_asset_original_deleted(uuid, uuid),
  public.get_owner_asset(uuid, uuid),
  public.hit_request_limit(text, integer, integer)
to service_role;
