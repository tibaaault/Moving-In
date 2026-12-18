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
--    select cron.unschedule('appart-rappels-visites');
--    drop table if exists public.appart_rappels, public.appart_abonnements, public.appart_vapid,
--      public.appart_cartons, public.appart_achats, public.appart_avis,
--      public.appart_annonces, public.appart_membres, public.appart_foyers cascade;
--    drop function if exists public.appart_est_membre(uuid),
--      public.appart_creer_foyer(text, text), public.appart_rejoindre(text, text),
--      public.appart_touch(), public.appart_statut_le(),
--      public.appart_photo_autorisee(text), public.appart_jeton_rappels() cascade;
--    puis vider et supprimer l'espace de stockage « appart-photos ».
-- ============================================================================

create table if not exists public.appart_foyers (
  id         uuid primary key default gen_random_uuid(),
  nom        text not null default 'Notre appart',
  code       text not null unique,
  -- Réglages communs : budget, poids du score, tâches du déménagement…
  -- Format décrit côté application (src/appart/types.ts).
  reglages   jsonb not null default '{}'::jsonb,
  -- Plan d'essai du couple (T2 d'exemple où poser nos meubles avant d'avoir trouvé).
  essai      jsonb,  -- contrainte appart_foyers_essai_objet plus bas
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
  -- aucun | exterieur | souterrain | box | a_cote (box loué à part, tout près)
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

-- ============================================================================
--  Ajouts : photos, temps réel, liste d'achats, suivi des statuts.
-- ============================================================================

-- Photos : un espace de stockage privé, un dossier par foyer
-- (<foyer_id>/<annonce_id>/<fichier>). Seuls les membres du foyer y accèdent.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('appart-photos', 'appart-photos', false, 6291456,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

create or replace function public.appart_photo_autorisee(chemin text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when split_part(chemin, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.appart_est_membre(split_part(chemin, '/', 1)::uuid)
    else false
  end;
$$;
revoke all on function public.appart_photo_autorisee(text) from public, anon;
grant execute on function public.appart_photo_autorisee(text) to authenticated;

drop policy if exists "appart photos lues par le foyer" on storage.objects;
create policy "appart photos lues par le foyer" on storage.objects
  for select to authenticated
  using (bucket_id = 'appart-photos' and public.appart_photo_autorisee(name));
drop policy if exists "appart photos ajoutées par le foyer" on storage.objects;
create policy "appart photos ajoutées par le foyer" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'appart-photos' and public.appart_photo_autorisee(name));
drop policy if exists "appart photos supprimées par le foyer" on storage.objects;
create policy "appart photos supprimées par le foyer" on storage.objects
  for delete to authenticated
  using (bucket_id = 'appart-photos' and public.appart_photo_autorisee(name));

alter table public.appart_annonces
  add column if not exists photos    jsonb not null default '[]'::jsonb,
  add column if not exists cuisine   text,
  add column if not exists ascenseur boolean,
  add column if not exists statut_le timestamptz not null default now();

-- Date du dernier changement de statut : sert aux relances.
create or replace function public.appart_statut_le()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.statut is distinct from old.statut then
    new.statut_le := now();
  end if;
  return new;
end;
$$;
drop trigger if exists appart_annonces_statut_le on public.appart_annonces;
create trigger appart_annonces_statut_le before update on public.appart_annonces
  for each row execute function public.appart_statut_le();

-- Liste d'achats pour meubler le logement.
create table if not exists public.appart_achats (
  id          uuid primary key default gen_random_uuid(),
  foyer_id    uuid not null references public.appart_foyers on delete cascade,
  nom         text not null check (char_length(nom) between 1 and 120),
  piece       text,
  -- jour1 | vite | plus_tard
  priorite    text not null default 'vite',
  prix_estime numeric,
  prix_reel   numeric,
  -- a_acheter | trouve | achete | deja
  statut      text not null default 'a_acheter',
  lien        text,
  notes       text,
  created_by  uuid references auth.users on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists appart_achats_foyer_idx on public.appart_achats (foyer_id);
revoke all on public.appart_achats from anon;
grant select, insert, update, delete on public.appart_achats to authenticated;
alter table public.appart_achats enable row level security;
drop policy if exists "appart achats du foyer" on public.appart_achats;
create policy "appart achats du foyer" on public.appart_achats
  for all to authenticated
  using (public.appart_est_membre(foyer_id))
  with check (public.appart_est_membre(foyer_id));
drop trigger if exists appart_achats_touch on public.appart_achats;
create trigger appart_achats_touch before update on public.appart_achats
  for each row execute function public.appart_touch();

-- Temps réel : chacun voit les changements de l'autre sans recharger.
do $$
declare t text;
begin
  foreach t in array array['appart_annonces', 'appart_avis', 'appart_membres', 'appart_foyers', 'appart_achats'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ============================================================================
--  État des lieux d'entrée relevé par le couple (pièces, compteurs, clés).
--  Format décrit côté application (src/appart/types.ts, type Edl).
-- ============================================================================
alter table public.appart_annonces
  add column if not exists edl jsonb not null default '{}'::jsonb;

-- ============================================================================
--  Plan du logement et meubles posés dessus (pièces, portes, fenêtres).
--  Format décrit côté application (src/appart/plan.ts, type Plan).
-- ============================================================================
alter table public.appart_annonces
  add column if not exists plan jsonb not null default '{}'::jsonb;
comment on column public.appart_annonces.plan is
  'Plan dessiné par le couple : pièces, ouvertures et meubles en centimètres (voir src/appart/plan.ts).';

-- Les dimensions des objets de la liste « Meubler », reprises sur les plans.
alter table public.appart_achats
  add column if not exists dimensions jsonb;
alter table public.appart_achats
  drop constraint if exists appart_achats_dimensions_objet;
alter table public.appart_achats
  add constraint appart_achats_dimensions_objet check (dimensions is null or jsonb_typeof(dimensions) = 'object');
comment on column public.appart_achats.dimensions is
  'Dimensions en cm de l''objet ({"l":220,"p":95,"h":85}) : reprises sur le plan des annonces.';

-- ============================================================================
--  Notifications : appareils abonnés, clés VAPID (lues par la fonction
--  serveur supabase/functions/appart-notifier uniquement).
-- ============================================================================
create table if not exists public.appart_abonnements (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  foyer_id   uuid not null references public.appart_foyers on delete cascade,
  p256dh     text not null,
  auth       text not null,
  appareil   text,
  created_at timestamptz not null default now()
);
create index if not exists appart_abonnements_foyer on public.appart_abonnements (foyer_id);
create index if not exists appart_abonnements_user on public.appart_abonnements (user_id);
alter table public.appart_abonnements enable row level security;
drop policy if exists "appart abonnements perso" on public.appart_abonnements;
create policy "appart abonnements perso" on public.appart_abonnements
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.appart_est_membre(foyer_id));

create table if not exists public.appart_vapid (
  id         int primary key default 1 check (id = 1),
  publique   text not null,
  privee     jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.appart_vapid enable row level security;
revoke all on public.appart_vapid from anon, authenticated;

-- ============================================================================
--  Rappels de visite : pg_cron appelle chaque heure la fonction
--  appart-notifier (action « rappels »), qui prévient les deux membres la
--  veille d'une visite à partir de 19 h, ou le jour même. Le jeton qui
--  authentifie l'appel est gardé dans Vault.
--  Pour retirer : select cron.unschedule('appart-rappels-visites');
-- ============================================================================
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create table if not exists public.appart_rappels (
  annonce_id uuid not null references public.appart_annonces(id) on delete cascade,
  visite_le  timestamptz not null,
  envoye_le  timestamptz not null default now(),
  primary key (annonce_id, visite_le)
);
alter table public.appart_rappels enable row level security;
revoke all on public.appart_rappels from anon, authenticated;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'appart_rappels_jeton') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'appart_rappels_jeton',
      'Jeton des rappels de visite (pg_cron vers appart-notifier)');
  end if;
end $$;

create or replace function public.appart_jeton_rappels()
returns text language sql stable security definer set search_path = ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = 'appart_rappels_jeton' limit 1 $$;
revoke all on function public.appart_jeton_rappels() from public, anon, authenticated;
grant execute on function public.appart_jeton_rappels() to service_role;

-- Remplacer l'adresse du projet si besoin.
select cron.schedule('appart-rappels-visites', '5 * * * *', $cron$
  select net.http_post(
    url := 'https://xgudadetlbegsouhyjtl.supabase.co/functions/v1/appart-notifier',
    headers := jsonb_build_object('Content-Type', 'application/json', 'X-Rappels', public.appart_jeton_rappels()),
    body := '{"action":"rappels"}'::jsonb,
    timeout_milliseconds := 15000
  );
$cron$);

-- ---------------------------------------------------------------------------
-- Plan d'essai partagé (ajouté après coup aux bases déjà créées).
alter table public.appart_foyers add column if not exists essai jsonb;
alter table public.appart_foyers drop constraint if exists appart_foyers_essai_objet;
alter table public.appart_foyers add constraint appart_foyers_essai_objet
  check (essai is null or jsonb_typeof(essai) = 'object');

-- Parking loué en plus du loyer, par mois (vide : compris dans le loyer ou sans objet).
alter table public.appart_annonces add column if not exists parking_prix numeric;
alter table public.appart_annonces drop constraint if exists appart_annonces_parking_prix_borne;
alter table public.appart_annonces add constraint appart_annonces_parking_prix_borne
  check (parking_prix is null or (parking_prix >= 0 and parking_prix <= 1000));

-- ============================================================================
--  Cartons du déménagement : numérotés, avec la pièce où ils vont et ce
--  qu'ils contiennent (« où est la bouilloire ? »).
-- ============================================================================
create table if not exists public.appart_cartons (
  id         uuid primary key default gen_random_uuid(),
  foyer_id   uuid not null references public.appart_foyers on delete cascade,
  numero     integer not null check (numero between 1 and 9999),
  piece      text not null default 'Divers' check (char_length(piece) between 1 and 40),
  contenu    text not null default '' check (char_length(contenu) <= 500),
  -- D'où il part : le prénom de celui ou celle chez qui il a été fait.
  chez       text check (chez is null or char_length(chez) <= 40),
  fragile    boolean not null default false,
  -- À ouvrir en premier (draps, bouilloire, papier toilette…).
  urgent     boolean not null default false,
  statut     text not null default 'pret' check (statut in ('pret', 'arrive', 'deballe')),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (foyer_id, numero)
);
revoke all on public.appart_cartons from anon;
grant select, insert, update, delete on public.appart_cartons to authenticated;
alter table public.appart_cartons enable row level security;
drop policy if exists "appart cartons du foyer" on public.appart_cartons;
create policy "appart cartons du foyer" on public.appart_cartons
  for all to authenticated
  using (public.appart_est_membre(foyer_id))
  with check (public.appart_est_membre(foyer_id));
drop trigger if exists appart_cartons_touch on public.appart_cartons;
create trigger appart_cartons_touch before update on public.appart_cartons
  for each row execute function public.appart_touch();
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'appart_cartons'
  ) then
    alter publication supabase_realtime add table public.appart_cartons;
  end if;
end $$;

-- ============================================================================
--  Idées déco : Claude regarde un tableau Pinterest (fonction appart-deco) et
--  en tire un style, une palette et des idées. Seule la fonction écrit (clé
--  service) ; les membres lisent et peuvent effacer.
-- ============================================================================
create table if not exists public.appart_inspirations (
  id         uuid primary key default gen_random_uuid(),
  foyer_id   uuid not null references public.appart_foyers on delete cascade,
  -- Le tableau Pinterest, ou null pour des captures envoyées.
  source     text check (source is null or char_length(source) <= 500),
  -- [{ vignette, lien, titre }] : les épingles regardées, dans l'ordre.
  epingles   jsonb not null default '[]'::jsonb,
  -- L'analyse de Claude (voir supabase/functions/appart-deco/analyse.ts).
  resultat   jsonb not null,
  modele     text,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists appart_inspirations_foyer_idx on public.appart_inspirations (foyer_id, created_at desc);
revoke all on public.appart_inspirations from anon, authenticated;
grant select, delete on public.appart_inspirations to authenticated;
alter table public.appart_inspirations enable row level security;
drop policy if exists "appart inspirations lues par le foyer" on public.appart_inspirations;
create policy "appart inspirations lues par le foyer" on public.appart_inspirations
  for select to authenticated using (public.appart_est_membre(foyer_id));
drop policy if exists "appart inspirations effacées par le foyer" on public.appart_inspirations;
create policy "appart inspirations effacées par le foyer" on public.appart_inspirations
  for delete to authenticated using (public.appart_est_membre(foyer_id));
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'appart_inspirations'
  ) then
    alter publication supabase_realtime add table public.appart_inspirations;
  end if;
end $$;

-- Chaque appel à l'API Claude : pour le plafond par 24 h, et pour voir ce
-- que ça coûte. Écrit par la fonction seulement, lu par les membres.
create table if not exists public.appart_ia (
  id         bigint generated always as identity primary key,
  foyer_id   uuid not null references public.appart_foyers on delete cascade,
  user_id    uuid references auth.users on delete set null,
  modele     text,
  entree     integer not null default 0,
  sortie     integer not null default 0,
  -- En dollars, au tarif public de l'API.
  cout       numeric(10, 4) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists appart_ia_foyer_idx on public.appart_ia (foyer_id, created_at desc);
revoke all on public.appart_ia from anon, authenticated;
grant select on public.appart_ia to authenticated;
alter table public.appart_ia enable row level security;
drop policy if exists "appart ia lue par le foyer" on public.appart_ia;
create policy "appart ia lue par le foyer" on public.appart_ia
  for select to authenticated using (public.appart_est_membre(foyer_id));
