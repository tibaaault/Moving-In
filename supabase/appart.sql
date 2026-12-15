-- ============================================================================
--  Appart — schéma Supabase de l'outil de recherche d'appartement
--
--  Même projet Supabase que Lang (donc mêmes comptes), mais tables à part,
--  toutes préfixées « appart_ » dans le schéma public : celui-ci est déjà
--  exposé par l'API, il n'y a aucun réglage à toucher dans le tableau de bord.
--  Le script peut être rejoué sans dommage.
--
--  Modèle : un « foyer » (le couple) regroupe ses membres, ses annonces et
--  leurs avis. On rejoint un foyer avec son code d'invitation ; chaque table
--  n'est lisible et modifiable que par les membres du foyer concerné, et un
--  foyer accepte deux membres au plus.
--
--  Pour tout retirer :
--    drop table if exists public.appart_avis, public.appart_annonces,
--      public.appart_membres, public.appart_foyers cascade;
--    drop function if exists public.appart_est_membre(uuid),
--      public.appart_creer_foyer(text, text), public.appart_rejoindre(text, text),
--      public.appart_touch();
-- ============================================================================

create table if not exists public.appart_foyers (
  id         uuid primary key default gen_random_uuid(),
  nom        text not null default 'Notre appart',
  code       text not null unique,
  -- Réglages communs : budget, poids du score, tâches du déménagement…
  -- Format décrit côté application (src/appart/types.ts).
  reglages   jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.appart_membres (
  foyer_id   uuid not null references public.appart_foyers on delete cascade,
  user_id    uuid not null references auth.users on delete cascade,
  prenom     text not null check (char_length(prenom) between 1 and 40),
  -- Lieu de travail : { label, lat, lon }
  travail    jsonb,
  -- Revenu net mensuel, facultatif, visible par l'autre membre du foyer.
  revenu     numeric,
  -- Pièces du dossier locataire cochées : { cle: true }
  dossier    jsonb not null default '{}'::jsonb,
  -- Situation pro : { contrat, employeur, poste, debut, fin, moins30 }
  situation  jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (foyer_id, user_id)
);

create table if not exists public.appart_annonces (
  id               uuid primary key default gen_random_uuid(),
  foyer_id         uuid not null references public.appart_foyers on delete cascade,
  titre            text not null default '',
  url              text,
  adresse          text,
  ville            text,
  lat              double precision,
  lon              double precision,
  loyer_hc         numeric,
  charges          numeric,
  surface          numeric,
  pieces           integer,
  meuble           boolean,
  -- aucun | exterieur | souterrain | box
  parking          text,
  -- facile | moyen | difficile
  stationnement    text,
  balcon           boolean,
  etage            text,
  dpe              text check (dpe is null or dpe ~ '^[A-G]$'),
  chauffage        text,
  frais_agence     numeric,
  depot            numeric,
  -- Loyer de référence majoré en €/m², obligatoire dans les annonces à Lille.
  loyer_ref_majore numeric,
  disponible_le    date,
  -- a_contacter | visite_prevue | visite | dossier_envoye | refuse | accepte | abandonne
  statut           text not null default 'a_contacter',
  visite_le        timestamptz,
  contact          text,
  notes            text,
  -- Checklist de visite : { cle: true | false } et remarques libres.
  checklist        jsonb not null default '{}'::jsonb,
  texte_source     text,
  created_by       uuid references auth.users on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Ajout ultérieur, pour une base créée avec une version antérieure du script.
alter table public.appart_membres add column if not exists situation jsonb not null default '{}'::jsonb;

create index if not exists appart_annonces_foyer_idx on public.appart_annonces (foyer_id);

create table if not exists public.appart_avis (
  annonce_id  uuid not null references public.appart_annonces on delete cascade,
  user_id     uuid not null references auth.users on delete cascade,
  foyer_id    uuid not null references public.appart_foyers on delete cascade,
  -- Notes de 1 à 5 par critère : { emplacement: 4, lumiere: 5, … }
  notes       jsonb not null default '{}'::jsonb,
  commentaire text,
  updated_at  timestamptz not null default now(),
  primary key (annonce_id, user_id)
);

create index if not exists appart_avis_foyer_idx on public.appart_avis (foyer_id);

-- ---------------------------------------------------------------------------
--  Appartenance à un foyer. « security definer » : la fonction lit
--  appart_membres sans repasser par ses propres politiques, ce qui évite une
--  récursion infinie dans la politique de cette même table.
-- ---------------------------------------------------------------------------
create or replace function public.appart_est_membre(f uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.appart_membres m
    where m.foyer_id = f and m.user_id = (select auth.uid())
  );
$$;

-- Créer un foyer et en devenir le premier membre, en une fois.
create or replace function public.appart_creer_foyer(p_nom text, p_prenom text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  f uuid;
  c text;
begin
  if (select auth.uid()) is null then
    raise exception 'Connexion requise';
  end if;
  -- Code court, lisible, sans caractères ambigus (0/O, 1/I/L).
  loop
    c := (
      select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
      from generate_series(1, 6)
    );
    exit when not exists (select 1 from public.appart_foyers where code = c);
  end loop;
  insert into public.appart_foyers (nom, code, created_by)
  values (coalesce(nullif(trim(p_nom), ''), 'Notre appart'), c, (select auth.uid()))
  returning id into f;
  insert into public.appart_membres (foyer_id, user_id, prenom)
  values (f, (select auth.uid()), trim(p_prenom));
  return f;
end;
$$;

-- Rejoindre un foyer avec son code d'invitation.
create or replace function public.appart_rejoindre(p_code text, p_prenom text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  f uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Connexion requise';
  end if;
  select id into f from public.appart_foyers where code = upper(trim(p_code)) for update;
  if f is null then
    raise exception 'Code inconnu';
  end if;
  -- Un foyer, c'est nous deux : une fois complet, le code ne sert plus à rien.
  if not exists (select 1 from public.appart_membres where foyer_id = f and user_id = (select auth.uid()))
     and (select count(*) from public.appart_membres where foyer_id = f) >= 2 then
    raise exception 'Espace complet';
  end if;
  insert into public.appart_membres (foyer_id, user_id, prenom)
  values (f, (select auth.uid()), trim(p_prenom))
  on conflict (foyer_id, user_id) do update set prenom = excluded.prenom;
  return f;
end;
$$;

revoke all on function public.appart_est_membre(uuid) from public, anon;
revoke all on function public.appart_creer_foyer(text, text) from public, anon;
revoke all on function public.appart_rejoindre(text, text) from public, anon;
grant execute on function public.appart_est_membre(uuid) to authenticated;
grant execute on function public.appart_creer_foyer(text, text) to authenticated;
grant execute on function public.appart_rejoindre(text, text) to authenticated;

-- ---------------------------------------------------------------------------
--  Droits et politiques. Rien pour « anon » : sans connexion, aucune ligne.
-- ---------------------------------------------------------------------------
revoke all on public.appart_foyers, public.appart_membres,
  public.appart_annonces, public.appart_avis from anon;
grant select, update on public.appart_foyers to authenticated;
grant select, update, delete on public.appart_membres to authenticated;
grant select, insert, update, delete on public.appart_annonces to authenticated;
grant select, insert, update, delete on public.appart_avis to authenticated;

alter table public.appart_foyers enable row level security;
alter table public.appart_membres enable row level security;
alter table public.appart_annonces enable row level security;
alter table public.appart_avis enable row level security;

drop policy if exists "appart foyer lu par ses membres" on public.appart_foyers;
create policy "appart foyer lu par ses membres" on public.appart_foyers
  for select to authenticated using (public.appart_est_membre(id));
drop policy if exists "appart foyer modifié par ses membres" on public.appart_foyers;
create policy "appart foyer modifié par ses membres" on public.appart_foyers
  for update to authenticated
  using (public.appart_est_membre(id)) with check (public.appart_est_membre(id));

-- Chacun voit les membres de ses foyers, mais ne modifie que sa propre fiche.
drop policy if exists "appart membres lus par le foyer" on public.appart_membres;
create policy "appart membres lus par le foyer" on public.appart_membres
  for select to authenticated using (public.appart_est_membre(foyer_id));
drop policy if exists "appart membre modifie sa fiche" on public.appart_membres;
create policy "appart membre modifie sa fiche" on public.appart_membres
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "appart membre quitte le foyer" on public.appart_membres;
create policy "appart membre quitte le foyer" on public.appart_membres
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "appart annonces du foyer" on public.appart_annonces;
create policy "appart annonces du foyer" on public.appart_annonces
  for all to authenticated
  using (public.appart_est_membre(foyer_id))
  with check (public.appart_est_membre(foyer_id));

-- Les avis de l'autre se lisent, mais chacun n'écrit que les siens.
drop policy if exists "appart avis lus par le foyer" on public.appart_avis;
create policy "appart avis lus par le foyer" on public.appart_avis
  for select to authenticated using (public.appart_est_membre(foyer_id));
drop policy if exists "appart avis écrits par leur auteur" on public.appart_avis;
create policy "appart avis écrits par leur auteur" on public.appart_avis
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.appart_est_membre(foyer_id));
drop policy if exists "appart avis modifiés par leur auteur" on public.appart_avis;
create policy "appart avis modifiés par leur auteur" on public.appart_avis
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.appart_est_membre(foyer_id));
drop policy if exists "appart avis supprimés par leur auteur" on public.appart_avis;
create policy "appart avis supprimés par leur auteur" on public.appart_avis
  for delete to authenticated using (user_id = (select auth.uid()));

-- Garder updated_at à jour sans dépendre de l'application.
create or replace function public.appart_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists appart_annonces_touch on public.appart_annonces;
create trigger appart_annonces_touch before update on public.appart_annonces
  for each row execute function public.appart_touch();
drop trigger if exists appart_avis_touch on public.appart_avis;
create trigger appart_avis_touch before update on public.appart_avis
  for each row execute function public.appart_touch();
