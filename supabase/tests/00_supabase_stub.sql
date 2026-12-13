-- 테스트 전용: 로컬 Postgres에 Supabase의 역할·스키마·기본 권한을 흉내 낸다. 운영 DB에 적용하지 않는다.
-- Supabase 환경 흉내: 역할, auth.users, storage.buckets, 기본 권한
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create table auth.users (id uuid primary key, is_anonymous boolean not null default false);
create schema extensions;
create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean, file_size_limit bigint, allowed_mime_types text[]);
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
grant usage on schema extensions to anon, authenticated, service_role;
