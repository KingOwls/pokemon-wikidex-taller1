-- Taller 1: tabla de persistencia para datos extraídos de WikiDex.
-- Ejecutar en Supabase > SQL Editor.

create table if not exists public.scraped_items (
  id bigint generated always as identity primary key,
  pokedex_number integer not null check (pokedex_number > 0),
  name text not null check (char_length(name) between 1 and 120),
  japanese_name text,
  types text[] not null check (cardinality(types) between 1 and 3),
  generation smallint not null check (generation between 1 and 20),
  source_url text not null unique,
  source_site text not null default 'WikiDex' check (source_site = 'WikiDex'),
  scraped_at timestamptz not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists scraped_items_pokedex_number_idx
  on public.scraped_items (pokedex_number);

create index if not exists scraped_items_created_at_idx
  on public.scraped_items (created_at desc);

create index if not exists scraped_items_generation_idx
  on public.scraped_items (generation);

create index if not exists scraped_items_types_gin_idx
  on public.scraped_items using gin (types);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists scraped_items_set_updated_at on public.scraped_items;
create trigger scraped_items_set_updated_at
before update on public.scraped_items
for each row execute function public.set_updated_at();

-- Defensa en profundidad: la tabla está expuesta por la API de Supabase,
-- pero no se concede acceso directo a usuarios anónimos o autenticados.
alter table public.scraped_items enable row level security;
revoke all on table public.scraped_items from anon, authenticated;
revoke all on sequence public.scraped_items_id_seq from anon, authenticated;

grant select, insert, update on table public.scraped_items to service_role;
grant usage, select on sequence public.scraped_items_id_seq to service_role;

-- Políticas explícitas para documentar que el backend es el actor autorizado.
-- La clave service_role también posee BYPASSRLS en Supabase; jamás debe ir al navegador.
drop policy if exists "Backend service role can read" on public.scraped_items;
create policy "Backend service role can read"
on public.scraped_items for select
to service_role
using (true);

drop policy if exists "Backend service role can insert" on public.scraped_items;
create policy "Backend service role can insert"
on public.scraped_items for insert
to service_role
with check (source_site = 'WikiDex');

drop policy if exists "Backend service role can update" on public.scraped_items;
create policy "Backend service role can update"
on public.scraped_items for update
to service_role
using (true)
with check (source_site = 'WikiDex');
