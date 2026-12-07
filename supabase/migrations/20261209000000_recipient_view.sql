-- W6 수신: 공개본이 가리키는 사진의 표시 크기(원본 비율 유지용). 링크가 유효하지 않으면 빈 결과.
-- 삭제·만료·중지·교체 후 1시간 경과 확인은 recipient_publication이 맡는다.

create function public.recipient_asset_sizes(p_token text, p_publication_id uuid)
returns table (asset_id uuid, width integer, height integer)
language sql
stable
set search_path = ''
as $$
  select a.id, a.width, a.height
  from public.recipient_publication(p_token, p_publication_id) rp
  join public.publications p on p.id = rp.publication_id
  join public.assets a on a.gift_id = rp.gift_id and a.id = any (p.asset_ids)
  where a.state = 'ready'
$$;

revoke execute on function public.recipient_asset_sizes(text, uuid) from public, anon, authenticated;
grant execute on function public.recipient_asset_sizes(text, uuid) to service_role;
