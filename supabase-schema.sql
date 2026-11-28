-- ============================================================================
-- Esports Match & Betting Tracker — Supabase schema
-- Run this whole file in the Supabase SQL Editor (Dashboard > SQL Editor).
-- It is idempotent (safe to re-run): uses IF NOT EXISTS / CREATE OR REPLACE.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- ENUMS / LOOKUPS are modelled with CHECK constraints (portable, simple).
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- players: exactly the two predefined users (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.players (
  id            uuid primary key default gen_random_uuid(),
  auth_user_id  uuid not null unique references auth.users (id) on delete cascade,
  display_name  text not null,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- rotation_settings: singleton row that owns the first-pick rotation cursor.
-- The row is locked FOR UPDATE inside create_match so concurrent creates can
-- never produce duplicate first-pick assignments.
-- ---------------------------------------------------------------------------
create table if not exists public.rotation_settings (
  id                        int  primary key default 1 check (id = 1),
  next_first_pick_player_id uuid references public.players (id) on delete set null,
  sequence_number           int  not null default 0,
  updated_at                timestamptz not null default now()
);

insert into public.rotation_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- matches: one row per esports series
-- ---------------------------------------------------------------------------
create table if not exists public.matches (
  id                   uuid primary key default gen_random_uuid(),
  title                text not null,
  team_a               text not null,
  team_b               text not null,
  series_format        text not null check (series_format in ('Bo1', 'Bo3', 'Bo5')),
  bet_amount           numeric(12, 2) not null check (bet_amount >= 0),
  payout_multiplier    numeric(6, 2)  not null default 2 check (payout_multiplier > 0),
  first_pick_player_id uuid not null references public.players (id),
  sequence_number      int  not null,
  status               text not null default 'upcoming' check (status in ('upcoming', 'done')),
  completion_type      text check (completion_type in ('completed', 'archived')),
  created_by           uuid not null references public.players (id),
  created_at           timestamptz not null default now(),
  completed_at         timestamptz,
  archived_at          timestamptz,
  check (team_a <> team_b)
);

create index if not exists idx_matches_status   on public.matches (status);
create index if not exists idx_matches_created  on public.matches (created_at desc);
create index if not exists idx_matches_seq      on public.matches (sequence_number);

-- ---------------------------------------------------------------------------
-- match_selections: exactly one row per player per match
-- ---------------------------------------------------------------------------
create table if not exists public.match_selections (
  id            uuid primary key default gen_random_uuid(),
  match_id      uuid not null references public.matches (id) on delete cascade,
  player_id     uuid not null references public.players (id) on delete cascade,
  selected_team text not null check (selected_team <> ''),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (match_id, player_id)
);

create index if not exists idx_sel_match on public.match_selections (match_id);

-- ---------------------------------------------------------------------------
-- games: the per-game entries auto-generated from the series format
-- ---------------------------------------------------------------------------
create table if not exists public.games (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid not null references public.matches (id) on delete cascade,
  game_number  int  not null check (game_number > 0),
  winning_team text,
  status       text not null default 'pending' check (status in ('pending', 'settled', 'voided')),
  settled_at   timestamptz,
  created_at   timestamptz not null default now(),
  unique (match_id, game_number)
);

create index if not exists idx_games_match on public.games (match_id);

-- ---------------------------------------------------------------------------
-- game_settlements: one row per player per settled game (financial truth)
-- ---------------------------------------------------------------------------
create table if not exists public.game_settlements (
  id               uuid primary key default gen_random_uuid(),
  game_id          uuid not null references public.games (id) on delete cascade,
  player_id        uuid not null references public.players (id) on delete cascade,
  stake            numeric(12, 2) not null,
  payout           numeric(12, 2) not null,
  net_profit_loss  numeric(12, 2) not null,
  created_at       timestamptz not null default now(),
  unique (game_id, player_id)
);

create index if not exists idx_settle_game   on public.game_settlements (game_id);
create index if not exists idx_settle_player on public.game_settlements (player_id);

-- ===========================================================================
-- Helper functions
-- ===========================================================================
create or replace function public.series_games_needed(fmt text)
returns int language sql immutable as $$
  select case fmt when 'Bo1' then 1 when 'Bo3' then 3 when 'Bo5' then 5 else 1 end;
$$;

create or replace function public.series_wins_needed(fmt text)
returns int language sql immutable as $$
  select case fmt when 'Bo1' then 1 when 'Bo3' then 2 when 'Bo5' then 3 else 1 end;
$$;

-- True when the current request comes from one of the two predefined players.
create or replace function public.is_player()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.players where auth_user_id = auth.uid());
$$;

-- Ensure the current authenticated user has a players row (self-healing for
-- accounts created before the trigger existed). Returns the row.
create or replace function public.ensure_my_player()
returns public.players
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row public.players;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select * into v_row from public.players where auth_user_id = v_uid;
  if v_row.id is null then
    insert into public.players (auth_user_id, display_name)
    values (v_uid, split_part(coalesce(auth.email(), 'player'), '@', 1))
    returning * into v_row;
  end if;

  -- Seed the rotation cursor the first time a player exists.
  update public.rotation_settings
     set next_first_pick_player_id = coalesce(
       next_first_pick_player_id,
       (select id from public.players order by created_at limit 1)
     ),
     updated_at = now()
   where id = 1;

  return v_row;
end;
$$;

-- ===========================================================================
-- Atomic mutations (all SECURITY DEFINER; validate caller is a player)
-- ===========================================================================

-- create_match: assigns + persists first pick from the locked rotation cursor.
create or replace function public.create_match(
  p_title text,
  p_team_a text,
  p_team_b text,
  p_series_format text,
  p_bet_amount numeric,
  p_payout_multiplier numeric,
  p_created_by uuid
) returns public.matches
language plpgsql security definer set search_path = public as $$
declare
  v_first   uuid;
  v_other   uuid;
  v_seq     int;
  v_match   public.matches;
  v_needed  int;
  v_i       int;
  v_creator uuid;
begin
  -- Resolve (or self-heal) the creator from the authenticated user, so a
  -- missing players row can never produce "invalid creator".
  select id into v_creator from public.players where auth_user_id = auth.uid();
  if v_creator is null then
    insert into public.players (auth_user_id, display_name)
    values (auth.uid(), split_part(coalesce(auth.email(), 'player'), '@', 1))
    returning id into v_creator;
  end if;

  if p_title is null or length(trim(p_title)) = 0 then raise exception 'title is required'; end if;
  if p_team_a is null or p_team_b is null or p_team_a = p_team_b then raise exception 'teams must differ'; end if;
  if p_series_format not in ('Bo1', 'Bo3', 'Bo5') then raise exception 'invalid series format'; end if;
  if p_bet_amount is null or p_bet_amount < 0 then raise exception 'invalid bet amount'; end if;

  -- Lock the singleton rotation row so concurrent creates serialise here.
  select next_first_pick_player_id, sequence_number
    into v_first, v_seq
    from public.rotation_settings where id = 1 for update;

  if v_first is null then raise exception 'rotation not initialized (set next_first_pick_player_id)'; end if;

  v_seq := v_seq + 1;

  insert into public.matches (
    title, team_a, team_b, series_format, bet_amount, payout_multiplier,
    first_pick_player_id, sequence_number, created_by
  ) values (
    trim(p_title), p_team_a, p_team_b, p_series_format, p_bet_amount,
    coalesce(p_payout_multiplier, 2), v_first, v_seq, v_creator
  ) returning * into v_match;

  v_needed := public.series_games_needed(p_series_format);
  for v_i in 1 .. v_needed loop
    insert into public.games (match_id, game_number) values (v_match.id, v_i);
  end loop;

  -- Flip the rotation to the other player for the NEXT created match.
  select id into v_other from public.players where id <> v_first order by created_at limit 1;

  update public.rotation_settings
     set next_first_pick_player_id = v_other,
         sequence_number           = v_seq,
         updated_at                = now()
   where id = 1;

  return v_match;
end;
$$;

-- set_selection: first picker picks; second player gets the opposite team.
-- Before betting locks (no settled game) either player may change the pick.
create or replace function public.set_selection(
  p_match_id uuid,
  p_team text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid     uuid := auth.uid();
  v_match   public.matches;
  v_second  uuid;
  v_existing int;
  v_locked  boolean;
begin
  if not public.is_player() then raise exception 'not authorized'; end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if v_match.id is null then raise exception 'match not found'; end if;
  if p_team <> v_match.team_a and p_team <> v_match.team_b then raise exception 'invalid team'; end if;

  select exists (select 1 from public.games where match_id = p_match_id and status = 'settled') into v_locked;
  if v_locked or v_match.status = 'done' then raise exception 'betting is locked'; end if;

  select count(*) into v_existing from public.match_selections where match_id = p_match_id;

  -- Only the first picker may make the initial selection.
  if v_existing = 0 and not exists (
    select 1 from public.players where id = v_match.first_pick_player_id and auth_user_id = v_uid
  ) then
    raise exception 'only the first picker may select first';
  end if;

  select id into v_second from public.players where id <> v_match.first_pick_player_id order by created_at limit 1;

  insert into public.match_selections (match_id, player_id, selected_team)
  values (p_match_id, v_match.first_pick_player_id, p_team)
  on conflict (match_id, player_id) do update
    set selected_team = excluded.selected_team, updated_at = now();

  insert into public.match_selections (match_id, player_id, selected_team)
  values (
    p_match_id, v_second,
    case when p_team = v_match.team_a then v_match.team_b else v_match.team_a end
  )
  on conflict (match_id, player_id) do update
    set selected_team = excluded.selected_team, updated_at = now();
end;
$$;

-- record_game_result: settle one game, pay both players, maybe complete series.
create or replace function public.record_game_result(
  p_match_id uuid,
  p_game_number int,
  p_winning_team text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := auth.uid();
  v_match    public.matches;
  v_game     public.games;
  v_sel      record;
  v_stake    numeric;
  v_payout   numeric;
  v_net      numeric;
  v_wins_a   int;
  v_wins_b   int;
  v_needed   int;
begin
  if not public.is_player() then raise exception 'not authorized'; end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if v_match.id is null then raise exception 'match not found'; end if;
  if v_match.status = 'done' then raise exception 'match is done'; end if;
  if p_winning_team <> v_match.team_a and p_winning_team <> v_match.team_b then raise exception 'invalid team'; end if;

  if (select count(*) from public.match_selections where match_id = p_match_id) < 2 then
    raise exception 'both players must select a team first';
  end if;

  select * into v_game from public.games
    where match_id = p_match_id and game_number = p_game_number for update;
  if v_game.id is null then raise exception 'game not found'; end if;
  if v_game.status <> 'pending' then raise exception 'game already has a result'; end if;

  v_needed := public.series_wins_needed(v_match.series_format);
  select count(*) filter (where winning_team = v_match.team_a) into v_wins_a
    from public.games where match_id = p_match_id and status = 'settled';
  select count(*) filter (where winning_team = v_match.team_b) into v_wins_b
    from public.games where match_id = p_match_id and status = 'settled';
  if v_wins_a >= v_needed or v_wins_b >= v_needed then raise exception 'series already complete'; end if;

  update public.games
     set winning_team = p_winning_team, status = 'settled', settled_at = now()
   where id = v_game.id;

  for v_sel in select player_id, selected_team from public.match_selections where match_id = p_match_id loop
    v_stake := v_match.bet_amount;
    if v_sel.selected_team = p_winning_team then
      v_payout := v_stake * v_match.payout_multiplier;
      v_net    := v_payout - v_stake;
    else
      v_payout := 0;
      v_net    := -v_stake;
    end if;
    insert into public.game_settlements (game_id, player_id, stake, payout, net_profit_loss)
    values (v_game.id, v_sel.player_id, v_stake, v_payout, v_net)
    on conflict (game_id, player_id) do update
      set stake = excluded.stake, payout = excluded.payout, net_profit_loss = excluded.net_profit_loss;
  end loop;

  select count(*) filter (where winning_team = v_match.team_a) into v_wins_a
    from public.games where match_id = p_match_id and status = 'settled';
  select count(*) filter (where winning_team = v_match.team_b) into v_wins_b
    from public.games where match_id = p_match_id and status = 'settled';
  if v_wins_a >= v_needed or v_wins_b >= v_needed then
    update public.matches
       set status = 'done', completion_type = 'completed', completed_at = now()
     where id = p_match_id;
  end if;
end;
$$;

-- correct_game_result: change a settled/voided game's winner and re-settle.
create or replace function public.correct_game_result(
  p_game_id uuid,
  p_new_winning_team text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_game   public.games;
  v_match  public.matches;
  v_sel    record;
  v_stake  numeric;
  v_payout numeric;
  v_net    numeric;
  v_needed int;
  v_wins_a int;
  v_wins_b int;
begin
  if not public.is_player() then raise exception 'not authorized'; end if;

  select * into v_game from public.games where id = p_game_id for update;
  if v_game.id is null then raise exception 'game not found'; end if;
  if v_game.status not in ('settled', 'voided') then raise exception 'game has no result to correct'; end if;

  select * into v_match from public.matches where id = v_game.match_id;
  if p_new_winning_team <> v_match.team_a and p_new_winning_team <> v_match.team_b then raise exception 'invalid team'; end if;

  -- Reopen the series while correcting, then re-evaluate completion below.
  update public.matches set status = 'upcoming', completion_type = null, completed_at = null where id = v_match.id;

  delete from public.game_settlements where game_id = p_game_id;

  update public.games set winning_team = p_new_winning_team, status = 'settled', settled_at = now() where id = p_game_id;

  for v_sel in select player_id, selected_team from public.match_selections where match_id = v_match.id loop
    v_stake := v_match.bet_amount;
    if v_sel.selected_team = p_new_winning_team then
      v_payout := v_stake * v_match.payout_multiplier;
      v_net    := v_payout - v_stake;
    else
      v_payout := 0;
      v_net    := -v_stake;
    end if;
    insert into public.game_settlements (game_id, player_id, stake, payout, net_profit_loss)
    values (p_game_id, v_sel.player_id, v_stake, v_payout, v_net);
  end loop;

  v_needed := public.series_wins_needed(v_match.series_format);
  select count(*) filter (where winning_team = v_match.team_a) into v_wins_a
    from public.games where match_id = v_match.id and status = 'settled';
  select count(*) filter (where winning_team = v_match.team_b) into v_wins_b
    from public.games where match_id = v_match.id and status = 'settled';
  if v_wins_a >= v_needed or v_wins_b >= v_needed then
    update public.matches set status = 'done', completion_type = 'completed', completed_at = now() where id = v_match.id;
  end if;
end;
$$;

-- void_game: refund both stakes (remove settlements) and void the game.
create or replace function public.void_game(p_game_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_game   public.games;
  v_match  public.matches;
  v_needed int;
  v_wins_a int;
  v_wins_b int;
begin
  if not public.is_player() then raise exception 'not authorized'; end if;

  select * into v_game from public.games where id = p_game_id for update;
  if v_game.id is null then raise exception 'game not found'; end if;

  select * into v_match from public.matches where id = v_game.match_id;

  update public.matches set status = 'upcoming', completion_type = null, completed_at = null where id = v_match.id;
  delete from public.game_settlements where game_id = p_game_id;
  update public.games set winning_team = null, status = 'voided', settled_at = null where id = p_game_id;

  v_needed := public.series_wins_needed(v_match.series_format);
  select count(*) filter (where winning_team = v_match.team_a) into v_wins_a
    from public.games where match_id = v_match.id and status = 'settled';
  select count(*) filter (where winning_team = v_match.team_b) into v_wins_b
    from public.games where match_id = v_match.id and status = 'settled';
  if v_wins_a >= v_needed or v_wins_b >= v_needed then
    update public.matches set status = 'done', completion_type = 'completed', completed_at = now() where id = v_match.id;
  end if;
end;
$$;

-- update_match: edit details / bet config (restricted after lock).
create or replace function public.update_match(
  p_match_id uuid,
  p_title text,
  p_team_a text,
  p_team_b text,
  p_series_format text,
  p_bet_amount numeric,
  p_payout_multiplier numeric
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := auth.uid();
  v_match    public.matches;
  v_settled  int;
  v_needed   int;
  v_i        int;
begin
  if not public.is_player() then raise exception 'not authorized'; end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if v_match.id is null then raise exception 'match not found'; end if;
  if p_title is null or length(trim(p_title)) = 0 then raise exception 'title is required'; end if;
  if p_team_a = p_team_b then raise exception 'teams must differ'; end if;

  select count(*) into v_settled from public.games where match_id = p_match_id and status = 'settled';

  if v_settled > 0 and (p_bet_amount <> v_match.bet_amount or p_series_format <> v_match.series_format) then
    raise exception 'cannot change bet amount or format after the first result';
  end if;

  if (p_team_a <> v_match.team_a or p_team_b <> v_match.team_b)
     and exists (select 1 from public.match_selections where match_id = p_match_id) then
    raise exception 'cannot change teams after a selection is made';
  end if;

  update public.matches
     set title = trim(p_title),
         team_a = p_team_a,
         team_b = p_team_b,
         series_format = p_series_format,
         bet_amount = p_bet_amount,
         payout_multiplier = coalesce(p_payout_multiplier, v_match.payout_multiplier)
   where id = p_match_id;

  -- Regenerate the game entries only if the format changed and nothing is settled.
  if p_series_format <> v_match.series_format and v_settled = 0 then
    delete from public.games where match_id = p_match_id;
    v_needed := public.series_games_needed(p_series_format);
    for v_i in 1 .. v_needed loop
      insert into public.games (match_id, game_number) values (p_match_id, v_i);
    end loop;
  end if;
end;
$$;

-- set_match_status: archive (done) or restore (upcoming) without losing data.
create or replace function public.set_match_status(
  p_match_id uuid,
  p_status text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_match public.matches;
begin
  if not public.is_player() then raise exception 'not authorized'; end if;
  if p_status not in ('upcoming', 'done') then raise exception 'invalid status'; end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if v_match.id is null then raise exception 'match not found'; end if;

  if p_status = 'done' then
    update public.matches
       set status = 'done',
           completion_type = case when completion_type = 'completed' then 'completed' else 'archived' end,
           archived_at = case when completion_type = 'completed' then archived_at else coalesce(archived_at, now()) end
     where id = p_match_id;
  else
    update public.matches
       set status = 'upcoming',
           archived_at = null,
           completion_type = case when completion_type = 'completed' then 'completed' else null end
     where id = p_match_id;
  end if;
end;
$$;

-- delete_match: hard delete (selections/games/settlements cascade).
create or replace function public.delete_match(p_match_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if not public.is_player() then raise exception 'not authorized'; end if;
  delete from public.matches where id = p_match_id;
  if not found then raise exception 'match not found'; end if;
end;
$$;

-- set_next_first_pick: choose who starts a new rotation sequence.
create or replace function public.set_next_first_pick(p_player_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if not public.is_player() then raise exception 'not authorized'; end if;
  if not exists (select 1 from public.players where id = p_player_id) then raise exception 'invalid player'; end if;
  update public.rotation_settings
     set next_first_pick_player_id = p_player_id, updated_at = now()
   where id = 1;
end;
$$;

-- ===========================================================================
-- Auto-provision a players row when an auth user is created, and seed the
-- rotation cursor the first time two players exist.
-- ===========================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.players (auth_user_id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(coalesce(new.email, 'player'), '@', 1))
  )
  on conflict (auth_user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Seed rotation cursor once (when players exist but cursor is still null).
update public.rotation_settings
   set next_first_pick_player_id = (select id from public.players order by created_at limit 1),
       updated_at = now()
 where id = 1 and next_first_pick_player_id is null
   and exists (select 1 from public.players);

-- ===========================================================================
-- Row Level Security
-- Direct client writes are NOT granted for matches/games/settlements; all
-- mutations go through the SECURITY DEFINER functions above. This prevents
-- bypassing the rotation / settlement logic from the client.
-- ===========================================================================
alter table public.players            enable row level security;
alter table public.rotation_settings  enable row level security;
alter table public.matches              enable row level security;
alter table public.match_selections     enable row level security;
alter table public.games                enable row level security;
alter table public.game_settlements     enable row level security;

-- players: readable by the two players; writes happen via trigger/dashboard only.
drop policy if exists "players readable by players" on public.players;
create policy "players readable by players" on public.players
  for select using (public.is_player());

-- rotation_settings: readable by players; writes via functions only.
drop policy if exists "rotation readable by players" on public.rotation_settings;
create policy "rotation readable by players" on public.rotation_settings
  for select using (public.is_player());

-- matches / selections / games / settlements: readable by players only.
drop policy if exists "matches readable by players" on public.matches;
create policy "matches readable by players" on public.matches
  for select using (public.is_player());

drop policy if exists "selections readable by players" on public.match_selections;
create policy "selections readable by players" on public.match_selections
  for select using (public.is_player());

drop policy if exists "games readable by players" on public.games;
create policy "games readable by players" on public.games
  for select using (public.is_player());

drop policy if exists "settlements readable by players" on public.game_settlements;
create policy "settlements readable by players" on public.game_settlements
  for select using (public.is_player());

-- reset_all: wipe every match (cascades selections/games/settlements) and
-- reset the first-pick rotation to the first player. Destructive.
create or replace function public.reset_all()
returns void
language plpgsql security definer set search_path = public as $$
declare v_first uuid;
begin
  if not public.is_player() then raise exception 'not authorized'; end if;
  delete from public.matches;
  select id into v_first from public.players order by created_at limit 1;
  update public.rotation_settings
     set sequence_number = 0,
         next_first_pick_player_id = v_first,
         updated_at = now()
   where id = 1;
end;
$$;

-- ===========================================================================
-- Table privileges
-- SECURITY DEFINER functions run as their owner, so the owner role needs table
-- grants; the client role needs SELECT (RLS still gates every row). Writes to
-- matches/games/settlements stay function-only (no client write policies).
-- ===========================================================================
grant usage on schema public to authenticated;

grant select on public.players            to authenticated;
grant select on public.rotation_settings  to authenticated;
grant select on public.matches              to authenticated;
grant select on public.match_selections     to authenticated;
grant select on public.games                to authenticated;
grant select on public.game_settlements     to authenticated;

-- Definer-function owner (postgres) must be able to read/write all tables.
grant select, insert, update, delete on public.players            to postgres;
grant select, insert, update, delete on public.rotation_settings  to postgres;
grant select, insert, update, delete on public.matches            to postgres;
grant select, insert, update, delete on public.match_selections   to postgres;
grant select, insert, update, delete on public.games              to postgres;
grant select, insert, update, delete on public.game_settlements   to postgres;

-- ===========================================================================
-- Function execution grants (authenticated only)
-- ===========================================================================
revoke all on function public.create_match(text, text, text, text, numeric, numeric, uuid) from public;
revoke all on function public.set_selection(uuid, text) from public;
revoke all on function public.record_game_result(uuid, int, text) from public;
revoke all on function public.correct_game_result(uuid, text) from public;
revoke all on function public.void_game(uuid) from public;
revoke all on function public.update_match(uuid, text, text, text, text, numeric, numeric) from public;
revoke all on function public.set_match_status(uuid, text) from public;
revoke all on function public.delete_match(uuid) from public;
revoke all on function public.set_next_first_pick(uuid) from public;

grant execute on function public.ensure_my_player() to authenticated;
grant execute on function public.reset_all() to authenticated;

grant execute on function public.create_match(text, text, text, text, numeric, numeric, uuid) to authenticated;
grant execute on function public.set_selection(uuid, text) to authenticated;
grant execute on function public.record_game_result(uuid, int, text) to authenticated;
grant execute on function public.correct_game_result(uuid, text) to authenticated;
grant execute on function public.void_game(uuid) to authenticated;
grant execute on function public.update_match(uuid, text, text, text, text, numeric, numeric) to authenticated;
grant execute on function public.set_match_status(uuid, text) to authenticated;
grant execute on function public.delete_match(uuid) to authenticated;
grant execute on function public.set_next_first_pick(uuid) to authenticated;

-- ===========================================================================
-- Realtime: publish all mutation tables
-- ===========================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'matches'
  ) then
    alter publication supabase_realtime add table public.matches;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'match_selections'
  ) then
    alter publication supabase_realtime add table public.match_selections;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'games'
  ) then
    alter publication supabase_realtime add table public.games;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'game_settlements'
  ) then
    alter publication supabase_realtime add table public.game_settlements;
  end if;
end $$;