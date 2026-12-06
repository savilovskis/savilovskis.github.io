-- Полоска: таблицы для фотобудки на двоих.
-- Запусти один раз: Supabase → проект Йети → SQL Editor → New query → вставь всё → Run.
-- Таблицы Йети не трогаются, у Полоски свои таблицы с префиксом polosk_.
--
-- Приватность: строку будки можно прочитать или изменить, только если клиент
-- прислал её код в заголовке x-polosk-booth. Без кода из ссылки чужие кадры
-- не прочитать и список будок не получить.

create table if not exists public.polosk_booths (
  code text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.polosk_frames (
  booth text not null references public.polosk_booths(code) on delete cascade,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (booth, id)
);

create or replace function public.polosk_code() returns text
language sql stable as $$
  select coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-polosk-booth', '')
$$;

alter table public.polosk_booths enable row level security;
alter table public.polosk_frames enable row level security;

drop policy if exists polosk_booths_by_code on public.polosk_booths;
create policy polosk_booths_by_code on public.polosk_booths
  for all to anon, authenticated
  using (code = public.polosk_code())
  with check (code = public.polosk_code());

drop policy if exists polosk_frames_by_code on public.polosk_frames;
create policy polosk_frames_by_code on public.polosk_frames
  for all to anon, authenticated
  using (booth = public.polosk_code())
  with check (booth = public.polosk_code());

create or replace function public.polosk_touch() returns trigger
language plpgsql as $$ begin new.updated_at = clock_timestamp(); return new; end $$;

drop trigger if exists polosk_booths_touch on public.polosk_booths;
create trigger polosk_booths_touch before update on public.polosk_booths
  for each row execute function public.polosk_touch();

drop trigger if exists polosk_frames_touch on public.polosk_frames;
create trigger polosk_frames_touch before update on public.polosk_frames
  for each row execute function public.polosk_touch();

-- Частичное обновление: дописывает поля в data, не затирая остальные.
create or replace function public.polosk_patch_booth(p_code text, p_patch jsonb) returns void
language sql security invoker as $$
  update public.polosk_booths set data = data || p_patch where code = p_code
$$;

create or replace function public.polosk_patch_frame(p_booth text, p_id text, p_patch jsonb) returns void
language sql security invoker as $$
  update public.polosk_frames set data = data || p_patch where booth = p_booth and id = p_id
$$;

grant select, insert, update, delete on public.polosk_booths, public.polosk_frames to anon, authenticated;
grant execute on function public.polosk_code(), public.polosk_patch_booth(text, jsonb), public.polosk_patch_frame(text, text, jsonb) to anon, authenticated;
