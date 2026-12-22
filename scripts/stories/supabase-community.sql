-- Blue Lava: histórias, comentários e denúncias (com moderação)
-- Corre este ficheiro no Supabase: SQL Editor > New query > colar > Run.
-- Pode ser corrido mais do que uma vez sem estragar nada.
--
-- Como funciona:
--  * Qualquer pessoa pode ENVIAR uma história ou comentário, mas fica "pending" (pendente).
--  * O site só MOSTRA o que tiver status = 'approved'. Quem aprova és tu, no Table Editor.
--  * Ninguém, através do site, consegue editar ou apagar nada.

-- 0. Limpar a versão antiga (a que permitia editar histórias a qualquer pessoa)
--    (só mexe nas tabelas se elas existirem, para não dar erro)
do $$
begin
  if to_regclass('public.stories') is not null then
    drop policy if exists "stories_update_public" on public.stories;
    drop policy if exists "stories_select_public" on public.stories;
    drop policy if exists "stories_insert_public" on public.stories;
  end if;
  if to_regclass('public.story_comments') is not null then
    drop policy if exists "story_comments_select_public" on public.story_comments;
    drop policy if exists "story_comments_insert_public" on public.story_comments;
  end if;
end $$;
drop table if exists public.story_comments;

-- 1. Categorias (para acrescentar uma nova: Table Editor > categories > Insert row)
create table if not exists public.categories (
  slug        text primary key check (slug ~ '^[a-z0-9-]{2,40}$'),
  label       text not null check (char_length(label) between 2 and 60),
  sort_order  int  not null default 100
);

insert into public.categories (slug, label, sort_order) values
  ('esquizofrenia', 'Esquizofrenia',          10),
  ('depressao',     'Depressão',              20),
  ('ansiedade',     'Ansiedade',              30),
  ('panico',        'Pânico',                 40),
  ('toc',           'TOC',                    50),
  ('bipolaridade',  'Perturbação bipolar',    60),
  ('tdah',          'TDAH',                   70),
  ('autismo',       'Autismo',                80),
  ('burnout',       'Burnout',                90),
  ('stress',        'Stress',                100),
  ('outra',         'Outra / ainda sem diagnóstico', 900)
on conflict (slug) do update set label = excluded.label, sort_order = excluded.sort_order;

-- 2. Histórias
create table if not exists public.stories (
  id          bigint generated always as identity primary key,
  category    text   not null references public.categories(slug),
  nickname    text   not null default '' check (char_length(nickname) <= 60),
  story_text  text   not null check (char_length(trim(story_text)) between 50 and 10000),
  status      text   not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  consent     boolean not null check (consent),
  created_at  timestamptz not null default now()
);
create index if not exists stories_status_created_idx on public.stories (status, created_at desc);
create index if not exists stories_category_idx on public.stories (category);

-- 3. Comentários (ou numa história, ou numa página de perturbação — nunca nos dois)
create table if not exists public.comments (
  id              bigint generated always as identity primary key,
  story_id        bigint references public.stories(id) on delete cascade,
  condition_slug  text   references public.categories(slug),
  nickname        text   not null default '' check (char_length(nickname) <= 60),
  comment_text    text   not null check (char_length(trim(comment_text)) between 2 and 1000),
  status          text   not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  consent         boolean not null check (consent),
  created_at      timestamptz not null default now(),
  check ((story_id is not null)::int + (condition_slug is not null)::int = 1)
);
create index if not exists comments_story_idx on public.comments (story_id, status);
create index if not exists comments_condition_idx on public.comments (condition_slug, status);

-- 4. Denúncias (só escrita: o site nunca as mostra)
create table if not exists public.reports (
  id           bigint generated always as identity primary key,
  target_type  text   not null check (target_type in ('story', 'comment')),
  target_id    bigint not null,
  created_at   timestamptz not null default now()
);

-- 5. Segurança por linhas
alter table public.categories enable row level security;
alter table public.stories    enable row level security;
alter table public.comments   enable row level security;
alter table public.reports    enable row level security;

drop policy if exists "categories_read"   on public.categories;
drop policy if exists "stories_read"      on public.stories;
drop policy if exists "stories_submit"    on public.stories;
drop policy if exists "comments_read"     on public.comments;
drop policy if exists "comments_submit"   on public.comments;
drop policy if exists "reports_submit"    on public.reports;

create policy "categories_read" on public.categories for select to anon, authenticated using (true);

create policy "stories_read"   on public.stories for select to anon, authenticated using (status = 'approved');
create policy "stories_submit" on public.stories for insert to anon, authenticated with check (status = 'pending' and consent);

create policy "comments_read"   on public.comments for select to anon, authenticated using (status = 'approved');
create policy "comments_submit" on public.comments for insert to anon, authenticated with check (status = 'pending' and consent);

create policy "reports_submit" on public.reports for insert to anon, authenticated with check (true);

-- 6. Permissões mínimas: ler o que é público, enviar só os campos permitidos
revoke all on public.categories, public.stories, public.comments, public.reports from anon, authenticated;

grant select on public.categories to anon, authenticated;
grant select on public.stories    to anon, authenticated;
grant select on public.comments   to anon, authenticated;

grant insert (category, nickname, story_text, consent)                     on public.stories  to anon, authenticated;
grant insert (story_id, condition_slug, nickname, comment_text, consent)   on public.comments to anon, authenticated;
grant insert (target_type, target_id)                                      on public.reports  to anon, authenticated;
