-- W5 발행·공유: 제작자가 공유 링크를 다시 보고, 발행 뒤 고친 내용이 있는지 알 수 있게 한다.
-- 공유 비밀값(share_token)은 get_share_link로만 돌려주고 목록·초안 조회에는 넣지 않는다.

-- 목록·초안 조회에 현재 공개본의 초안 revision을 더한다(반환 형식이 바뀌므로 다시 만든다).
drop function public.list_gifts(uuid);
create function public.list_gifts(p_owner uuid)
returns table (
  gift_id uuid,
  status text,
  recipient_name text,
  draft_revision integer,
  updated_at timestamptz,
  draft_expires_at timestamptz,
  first_published_at timestamptz,
  expires_at timestamptz,
  is_expired boolean,
  published_revision integer
)
language sql
stable
set search_path = ''
as $$
  select g.id, g.status, d.document ->> 'recipientName', d.revision, g.updated_at,
         g.draft_expires_at, g.first_published_at, g.expires_at, g.draft_expires_at <= now(),
         p.draft_revision
  from public.gifts g
  join public.drafts d on d.gift_id = g.id
  left join public.publications p on p.id = g.active_publication_id
  where p_owner is not null and g.owner_id = p_owner and g.status <> 'deleted'
  order by g.updated_at desc
$$;

drop function public.get_draft(uuid, uuid);
create function public.get_draft(p_owner uuid, p_gift_id uuid)
returns table (
  gift_id uuid,
  status text,
  revision integer,
  document jsonb,
  draft_expires_at timestamptz,
  first_published_at timestamptz,
  expires_at timestamptz,
  is_expired boolean,
  published_revision integer
)
language sql
stable
set search_path = ''
as $$
  select g.id, g.status, d.revision, d.document, g.draft_expires_at,
         g.first_published_at, g.expires_at, g.draft_expires_at <= now(), p.draft_revision
  from public.gifts g
  join public.drafts d on d.gift_id = g.id
  left join public.publications p on p.id = g.active_publication_id
  where p_owner is not null and g.owner_id = p_owner and g.id = p_gift_id and g.status <> 'deleted'
$$;

-- 공유 화면용. 소유자의 선물이 발행돼 있고 지금 열 수 있는 상태(중지·만료·삭제 아님)일 때만 링크를 돌려준다.
create function public.get_share_link(p_owner uuid, p_gift_id uuid)
returns table (
  share_token text,
  expires_at timestamptz,
  published_at timestamptz,
  published_revision integer,
  draft_revision integer
)
language sql
stable
set search_path = ''
as $$
  select g.share_token, g.expires_at, p.published_at, p.draft_revision, d.revision
  from public.gifts g
  join public.publications p on p.id = g.active_publication_id
  join public.drafts d on d.gift_id = g.id
  where p_owner is not null and g.owner_id = p_owner and g.id = p_gift_id
    and g.status = 'active' and g.expires_at > now()
$$;

revoke execute on function public.list_gifts(uuid), public.get_draft(uuid, uuid), public.get_share_link(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.list_gifts(uuid), public.get_draft(uuid, uuid), public.get_share_link(uuid, uuid)
  to service_role;
