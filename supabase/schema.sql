-- Företagare i Sverige – databas
-- Kör hela filen i Supabase → SQL Editor (en gång, i ett nytt projekt).

create extension if not exists unaccent;

-- ─────────────────────────────────────────────
-- Profiler (en per inloggad användare)
-- ─────────────────────────────────────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  namn        text,
  roll        text not null default 'medlem' check (roll in ('medlem','admin')),
  created_at  timestamptz not null default now()
);

-- ─────────────────────────────────────────────
-- Företag (en per medlem i v1)
-- ─────────────────────────────────────────────
create table if not exists public.companies (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null unique references auth.users(id) on delete cascade,
  namn         text not null check (char_length(namn) between 2 and 120),
  slug         text not null unique,
  orgnr        text not null unique check (orgnr ~ '^\d{6}-\d{4}$'),
  -- Org.nr visas bara publikt för juridiska personer (AB, HB, ek. för. …).
  -- En enskild firmas "org.nr" är ägarens personnummer och får aldrig bli publikt.
  orgnr_publik text generated always as (
    case when substring(orgnr from 3 for 2)::int >= 20 then orgnr end
  ) stored,
  bransch      text not null,
  lan          text not null,
  ort          text check (char_length(ort) <= 80),
  startar      int  check (startar between 1800 and 2100),
  anstallda    text check (anstallda in ('1','2-4','5-9','10-19','20-49','50-249','250+')),
  beskrivning  text check (char_length(beskrivning) <= 2000),
  webb         text check (char_length(webb) <= 200),
  epost        text check (char_length(epost) <= 200),
  telefon      text check (char_length(telefon) <= 40),
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists companies_status_idx on public.companies(status);

-- ─────────────────────────────────────────────
-- Hjälpfunktioner
-- ─────────────────────────────────────────────
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and roll = 'admin');
$$;

create or replace function public.make_slug(txt text)
returns text language plpgsql as $$
declare base text; s text; n int := 1;
begin
  base := lower(unaccent(coalesce(txt,'')));
  base := regexp_replace(base, '[^a-z0-9]+', '-', 'g');
  base := trim(both '-' from base);
  if base = '' then base := 'foretag'; end if;
  s := base;
  while exists (select 1 from public.companies where slug = s) loop
    n := n + 1; s := base || '-' || n;
  end loop;
  return s;
end $$;

-- Sätt slug, updated_at och skydda status/ägare mot ändring av vanliga medlemmar
create or replace function public.companies_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.slug := public.make_slug(new.namn);
    if not public.is_admin() and auth.uid() is not null then
      new.status := 'pending';
      new.owner  := auth.uid();
    end if;
  else
    new.updated_at := now();
    if not public.is_admin() and auth.uid() is not null then
      -- Avslagen profil som rättas skickas tillbaka för granskning
      new.status := case when old.status = 'rejected' then 'pending' else old.status end;
      new.owner  := old.owner;
      new.slug   := old.slug;
      new.orgnr  := old.orgnr;   -- org.nr kan bara ändras av admin
    end if;
  end if;
  return new;
end $$;

drop trigger if exists companies_bw on public.companies;
create trigger companies_bw before insert or update on public.companies
  for each row execute function public.companies_before_write();

-- Ny användare → profil + (om uppgifter skickades vid registrering) företag
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, namn)
  values (new.id, new.email, nullif(m->>'kontaktnamn',''))
  on conflict (id) do nothing;

  if coalesce(m->>'namn','') <> '' and coalesce(m->>'orgnr','') <> '' then
    begin
      insert into public.companies (owner, namn, slug, orgnr, bransch, lan, ort, startar, anstallda, beskrivning, webb, epost, telefon)
      values (
        new.id, m->>'namn', '', m->>'orgnr', m->>'bransch', m->>'lan',
        nullif(m->>'ort',''), nullif(m->>'startar','')::int, nullif(m->>'anstallda',''),
        nullif(m->>'beskrivning',''), nullif(m->>'webb',''), nullif(m->>'epost',''), nullif(m->>'telefon','')
      );
    exception when others then
      -- t.ex. org.nr finns redan: kontot skapas ändå, medlemmen lägger till företaget under "Mitt konto"
      null;
    end;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────
alter table public.profiles  enable row level security;
alter table public.companies enable row level security;

drop policy if exists "egen profil läs"   on public.profiles;
drop policy if exists "egen profil ändra" on public.profiles;
drop policy if exists "admin profiler"    on public.profiles;
create policy "egen profil läs"   on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "admin profiler"    on public.profiles for update using (public.is_admin());

drop policy if exists "publika företag"  on public.companies;
drop policy if exists "eget företag läs" on public.companies;
drop policy if exists "eget företag ny"  on public.companies;
drop policy if exists "eget företag ändra" on public.companies;
drop policy if exists "admin företag"    on public.companies;
create policy "publika företag"    on public.companies for select using (status = 'approved');
create policy "eget företag läs"   on public.companies for select using (owner = auth.uid());
create policy "eget företag ny"    on public.companies for insert with check (owner = auth.uid());
create policy "eget företag ändra" on public.companies for update using (owner = auth.uid());
create policy "admin företag"      on public.companies for all using (public.is_admin()) with check (public.is_admin());

-- Kolumnrättigheter: orgnr (kan vara ett personnummer) går inte att läsa via API:t.
revoke all on public.companies from anon, authenticated;
grant select (id, namn, slug, orgnr_publik, bransch, lan, ort, startar, anstallda, beskrivning,
              webb, epost, telefon, status, created_at, updated_at) on public.companies to anon, authenticated;
grant insert (namn, orgnr, bransch, lan, ort, startar, anstallda, beskrivning, webb, epost, telefon, owner)
  on public.companies to authenticated;
grant update (namn, orgnr, bransch, lan, ort, startar, anstallda, beskrivning, webb, epost, telefon, status)
  on public.companies to authenticated;
grant delete on public.companies to authenticated;

-- Medlemmen läser sitt eget företag inkl. fullständigt org.nr
create or replace function public.eget_foretag()
returns setof public.companies language sql stable security definer set search_path = public as $$
  select * from public.companies where owner = auth.uid();
$$;

-- Admin läser alla företag inkl. org.nr och ägarens e-post
create or replace function public.admin_foretag()
returns table (c public.companies, agare_epost text) language sql stable security definer set search_path = public as $$
  select c, p.email from public.companies c left join public.profiles p on p.id = c.owner
  where public.is_admin() order by c.created_at desc;
$$;

revoke execute on function public.eget_foretag()  from public, anon;
revoke execute on function public.admin_foretag() from public, anon;
grant  execute on function public.eget_foretag()  to authenticated;
grant  execute on function public.admin_foretag() to authenticated;

-- ─────────────────────────────────────────────
-- Gör dig själv till admin (byt e-post), kör efter att du registrerat dig:
-- update public.profiles set roll = 'admin' where email = 'din@epost.se';
-- ─────────────────────────────────────────────

-- ═════════════════════════════════════════════
-- Förlansering: intresseanmälan (mejlutskick) och idélåda
-- Kan köras separat om resten av schemat redan finns.
-- ═════════════════════════════════════════════
create table if not exists public.intresse (
  id          uuid primary key default gen_random_uuid(),
  epost       text not null unique check (epost ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(epost) <= 200),
  namn        text check (char_length(namn) <= 100),
  foretag     text check (char_length(foretag) <= 120),
  intressen   text[] not null default '{}' check (cardinality(intressen) <= 10),
  samtycke    boolean not null check (samtycke),
  avregistrerad boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.ideer (
  id          uuid primary key default gen_random_uuid(),
  ide         text not null check (char_length(ide) between 5 and 3000),
  namn        text check (char_length(namn) <= 100),
  epost       text check (char_length(epost) <= 200),
  hanterad    boolean not null default false,
  created_at  timestamptz not null default now()
);

alter table public.intresse enable row level security;
alter table public.ideer    enable row level security;

-- Vem som helst får skicka in, ingen utom admin får läsa
revoke all on public.intresse, public.ideer from anon, authenticated;
grant insert (epost, namn, foretag, intressen, samtycke) on public.intresse to anon, authenticated;
grant insert (ide, namn, epost)                         on public.ideer    to anon, authenticated;
grant select, update, delete on public.intresse, public.ideer to authenticated;

drop policy if exists "skicka intresse" on public.intresse;
drop policy if exists "admin intresse"  on public.intresse;
drop policy if exists "skicka idé"      on public.ideer;
drop policy if exists "admin idéer"     on public.ideer;
create policy "skicka intresse" on public.intresse for insert to anon, authenticated with check (samtycke);
create policy "admin intresse"  on public.intresse for all using (public.is_admin()) with check (public.is_admin());
create policy "skicka idé"      on public.ideer    for insert to anon, authenticated with check (true);
create policy "admin idéer"     on public.ideer    for all using (public.is_admin()) with check (public.is_admin());
