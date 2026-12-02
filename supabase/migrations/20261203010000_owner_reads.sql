-- 제작자 읽기 함수 (서버 전용). 소유자 것만, 삭제된 선물은 제외한다.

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
  is_expired boolean
)
language sql
stable
set search_path = ''
as $$
  select g.id, g.status, d.document ->> 'recipientName', d.revision, g.updated_at,
         g.draft_expires_at, g.first_published_at, g.expires_at, g.draft_expires_at <= now()
  from public.gifts g
  join public.drafts d on d.gift_id = g.id
  where p_owner is not null and g.owner_id = p_owner and g.status <> 'deleted'
  order by g.updated_at desc
$$;

create function public.get_draft(p_owner uuid, p_gift_id uuid)
returns table (
  gift_id uuid,
  status text,
  revision integer,
  document jsonb,
  draft_expires_at timestamptz,
  first_published_at timestamptz,
  expires_at timestamptz,
  is_expired boolean
)
language sql
stable
set search_path = ''
as $$
  select g.id, g.status, d.revision, d.document, g.draft_expires_at,
         g.first_published_at, g.expires_at, g.draft_expires_at <= now()
  from public.gifts g
  join public.drafts d on d.gift_id = g.id
  where p_owner is not null and g.owner_id = p_owner and g.id = p_gift_id and g.status <> 'deleted'
$$;

revoke execute on function public.list_gifts(uuid), public.get_draft(uuid, uuid) from public, anon, authenticated;
grant execute on function public.list_gifts(uuid), public.get_draft(uuid, uuid) to service_role;
