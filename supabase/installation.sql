-- À coller une seule fois dans Supabase : SQL Editor > New query > Run.
-- Une ligne par compte, visible et modifiable uniquement par ce compte.
create table if not exists public.sauvegardes (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 5000000),
  rev integer not null default 1,
  maj timestamptz not null default now()
);

-- Copie de sécurité : l'état d'avant, une fois par jour, 30 jours gardés. L'appli n'y a pas accès.
create table if not exists public.sauvegardes_archives (
  user_id uuid not null references auth.users (id) on delete cascade,
  jour date not null default current_date,
  data jsonb not null,
  primary key (user_id, jour)
);

alter table public.sauvegardes enable row level security;
alter table public.sauvegardes_archives enable row level security;
revoke all on public.sauvegardes, public.sauvegardes_archives from anon, authenticated;
grant select, insert, update on public.sauvegardes to authenticated;

drop policy if exists "lire la sienne" on public.sauvegardes;
drop policy if exists "créer la sienne" on public.sauvegardes;
drop policy if exists "modifier la sienne" on public.sauvegardes;
create policy "lire la sienne" on public.sauvegardes for select to authenticated using ((select auth.uid()) = user_id);
create policy "créer la sienne" on public.sauvegardes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "modifier la sienne" on public.sauvegardes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.archiver_sauvegarde() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.sauvegardes_archives (user_id, data) values (old.user_id, old.data) on conflict do nothing;
  delete from public.sauvegardes_archives where user_id = old.user_id and jour < current_date - 30;
  new.maj := now();
  return new;
end $$;
revoke all on function public.archiver_sauvegarde() from public, anon, authenticated;

drop trigger if exists archiver on public.sauvegardes;
create trigger archiver before update on public.sauvegardes for each row execute function public.archiver_sauvegarde();
