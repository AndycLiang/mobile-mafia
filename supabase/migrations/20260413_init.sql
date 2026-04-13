-- Mobile Mafia / Daily Deduction schema
-- Run with: supabase db reset (or migration apply)

create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'team_type') then
    create type public.team_type as enum ('investigators', 'eliminators', 'chaos');
  end if;
  if not exists (select 1 from pg_type where typname = 'game_status') then
    create type public.game_status as enum ('lobby', 'active', 'finished', 'cancelled');
  end if;
  if not exists (select 1 from pg_type where typname = 'phase_type') then
    create type public.phase_type as enum ('action', 'discussion', 'voting', 'results');
  end if;
  if not exists (select 1 from pg_type where typname = 'message_visibility') then
    create type public.message_visibility as enum ('public', 'whisper', 'system', 'spectator');
  end if;
  if not exists (select 1 from pg_type where typname = 'action_status') then
    create type public.action_status as enum ('submitted', 'resolved', 'invalid');
  end if;
  if not exists (select 1 from pg_type where typname = 'target_rule') then
    create type public.target_rule as enum ('player', 'message', 'none');
  end if;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (char_length(username) between 3 and 24),
  avatar_url text,
  games_played integer not null default 0,
  wins integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  team public.team_type not null,
  ability_description text not null,
  target_rule public.target_rule not null default 'none',
  created_at timestamptz not null default now()
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique check (char_length(invite_code) = 6),
  host_id uuid not null references public.profiles(id) on delete restrict,
  status public.game_status not null default 'lobby',
  min_players integer not null default 6 check (min_players between 6 and 10),
  max_players integer not null default 10 check (max_players between 6 and 10),
  is_private boolean not null default false,
  day_number integer not null default 1,
  winner_team public.team_type,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz
);

create table if not exists public.game_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid references public.roles(id) on delete set null,
  team public.team_type,
  is_alive boolean not null default true,
  is_ready boolean not null default false,
  is_host boolean not null default false,
  is_spectator boolean not null default false,
  eliminated_day integer,
  joined_at timestamptz not null default now(),
  unique (game_id, user_id)
);

create table if not exists public.daily_cycles (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  day_number integer not null,
  phase public.phase_type not null default 'action',
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  resolved_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  unique (game_id, day_number)
);

create table if not exists public.actions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  cycle_day integer not null,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  role_key text not null,
  target_player_id uuid references public.profiles(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  status public.action_status not null default 'submitted',
  created_at timestamptz not null default now(),
  unique (game_id, cycle_day, actor_id)
);

create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  cycle_day integer not null,
  voter_id uuid not null references public.profiles(id) on delete cascade,
  target_player_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (game_id, cycle_day, voter_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  cycle_day integer not null,
  sender_id uuid references public.profiles(id) on delete set null,
  display_sender_id uuid references public.profiles(id) on delete set null,
  target_user_id uuid references public.profiles(id) on delete set null,
  visibility public.message_visibility not null default 'public',
  content text not null check (char_length(content) between 1 and 900),
  is_anonymous boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.message_effects (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  cycle_day integer not null,
  effect_type text not null check (effect_type in ('silence', 'mimic')),
  actor_id uuid not null references public.profiles(id) on delete cascade,
  target_player_id uuid references public.profiles(id) on delete set null,
  spoof_sender_id uuid references public.profiles(id) on delete set null,
  expires_day integer not null,
  is_consumed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  unique (user_id, friend_id),
  check (user_id <> friend_id)
);

create index if not exists idx_games_status on public.games(status);
create index if not exists idx_game_players_game on public.game_players(game_id);
create index if not exists idx_game_players_user on public.game_players(user_id);
create index if not exists idx_daily_cycles_game_day on public.daily_cycles(game_id, day_number desc);
create index if not exists idx_messages_game_created on public.messages(game_id, created_at);
create index if not exists idx_messages_game_visibility on public.messages(game_id, visibility);
create index if not exists idx_actions_game_day on public.actions(game_id, cycle_day);
create index if not exists idx_votes_game_day on public.votes(game_id, cycle_day);
create index if not exists idx_effects_game_expires on public.message_effects(game_id, expires_day);
create index if not exists idx_friendships_user on public.friendships(user_id);

-- Helpers
create or replace function public.is_game_member(p_game_id uuid, p_user_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.game_players gp
    where gp.game_id = p_game_id
      and gp.user_id = p_user_id
  );
$$;

-- Role seed
insert into public.roles (key, name, team, ability_description, target_rule)
values
  ('echo_analyst', 'Echo Analyst', 'investigators', 'Replay one message from yesterday anonymously to the lobby.', 'message'),
  ('pattern_diver', 'Pattern Diver', 'investigators', 'Receives a private metadata clue about yesterday''s chatter patterns.', 'none'),
  ('signal_guard', 'Signal Guard', 'investigators', 'Protect one player from the first elimination attempt each day.', 'player'),
  ('silencer', 'Silencer', 'eliminators', 'Obfuscate one player''s public messages for one day.', 'player'),
  ('mimic', 'Mimic', 'eliminators', 'Next public message appears as another player.', 'player'),
  ('tracebreaker', 'Tracebreaker', 'eliminators', 'Nominate a target for bad-team elimination.', 'player'),
  ('time_leaker', 'Time Leaker', 'chaos', 'Leak partial vote trends before results lock.', 'none')
on conflict (key) do update
set
  name = excluded.name,
  team = excluded.team,
  ability_description = excluded.ability_description,
  target_rule = excluded.target_rule;

-- Start game and assign hidden roles
create or replace function public.start_game(p_game_id uuid)
returns public.games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games;
  v_player_ids uuid[];
  v_player_count integer;
  v_min_players integer;
  v_elim_count integer;
  v_chaos_count integer;
  v_idx integer;
  v_user_id uuid;
  v_role_id uuid;
  v_investigator_roles uuid[];
  v_eliminator_roles uuid[];
  v_chaos_roles uuid[];
begin
  if auth.role() <> 'service_role' and auth.uid() is distinct from (select host_id from public.games where id = p_game_id) then
    raise exception 'Only host can start game';
  end if;

  select * into v_game from public.games where id = p_game_id for update;
  if not found then
    raise exception 'Game not found';
  end if;
  if v_game.status <> 'lobby' then
    raise exception 'Game must be in lobby status';
  end if;

  select array_agg(gp.user_id order by random()), count(*)
    into v_player_ids, v_player_count
  from public.game_players gp
  where gp.game_id = p_game_id and gp.is_ready = true;

  v_min_players := v_game.min_players;
  if v_player_count < v_min_players then
    raise exception 'Need at least % ready players to start', v_min_players;
  end if;

  v_elim_count := case when v_player_count <= 7 then 2 else 3 end;
  v_chaos_count := case when v_player_count >= 8 then 1 else 0 end;

  select array_agg(id order by random()) into v_investigator_roles from public.roles where team = 'investigators';
  select array_agg(id order by random()) into v_eliminator_roles from public.roles where team = 'eliminators';
  select array_agg(id order by random()) into v_chaos_roles from public.roles where team = 'chaos';

  if v_investigator_roles is null or v_eliminator_roles is null or (v_chaos_count > 0 and v_chaos_roles is null) then
    raise exception 'Role table not seeded';
  end if;

  for v_idx in 1..v_player_count loop
    v_user_id := v_player_ids[v_idx];
    if v_idx <= v_elim_count then
      v_role_id := v_eliminator_roles[((v_idx - 1) % array_length(v_eliminator_roles, 1)) + 1];
      update public.game_players
      set role_id = v_role_id, team = 'eliminators', is_alive = true, is_spectator = false
      where game_id = p_game_id and user_id = v_user_id;
    elsif v_idx <= v_elim_count + v_chaos_count then
      v_role_id := v_chaos_roles[((v_idx - 1) % greatest(array_length(v_chaos_roles, 1), 1)) + 1];
      update public.game_players
      set role_id = v_role_id, team = 'chaos', is_alive = true, is_spectator = false
      where game_id = p_game_id and user_id = v_user_id;
    else
      v_role_id := v_investigator_roles[((v_idx - 1) % array_length(v_investigator_roles, 1)) + 1];
      update public.game_players
      set role_id = v_role_id, team = 'investigators', is_alive = true, is_spectator = false
      where game_id = p_game_id and user_id = v_user_id;
    end if;
  end loop;

  update public.game_players
  set is_spectator = true, is_alive = false
  where game_id = p_game_id and is_ready = false;

  delete from public.daily_cycles where game_id = p_game_id;
  delete from public.actions where game_id = p_game_id;
  delete from public.votes where game_id = p_game_id;
  delete from public.message_effects where game_id = p_game_id;

  update public.games
  set status = 'active',
      day_number = 1,
      winner_team = null,
      started_at = now(),
      ended_at = null
  where id = p_game_id;

  insert into public.daily_cycles (game_id, day_number, phase, starts_at, ends_at, metadata)
  values (p_game_id, 1, 'action', now(), now() + interval '8 hours', '{}'::jsonb);

  insert into public.messages (game_id, cycle_day, visibility, content, metadata)
  values (
    p_game_id,
    1,
    'system',
    'Day 1 started. Submit your daily ability before the timer ends.',
    jsonb_build_object('event', 'day_start')
  );

  return (select g from public.games g where g.id = p_game_id);
end;
$$;

grant execute on function public.start_game(uuid) to authenticated, service_role;

create or replace function public.resolve_voting_day(p_game_id uuid, p_cycle_day integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vote_target uuid;
  v_vote_count integer := 0;
  v_elim_target uuid;
  v_elim_count integer := 0;
  v_guard_target uuid;
  v_eliminated_ids uuid[] := '{}';
  v_already_dead boolean;
  v_top_sender uuid;
  v_top_count integer;
  v_summary text := '';
  v_invest_alive integer;
  v_elim_alive integer;
  v_winner public.team_type;
  v_actor record;
  v_candidate_message text;
begin
  -- Public vote result
  with tally as (
    select v.target_player_id, count(*)::int as c
    from public.votes v
    join public.game_players gp_voter
      on gp_voter.game_id = v.game_id and gp_voter.user_id = v.voter_id and gp_voter.is_alive = true
    join public.game_players gp_target
      on gp_target.game_id = v.game_id and gp_target.user_id = v.target_player_id and gp_target.is_alive = true
    where v.game_id = p_game_id and v.cycle_day = p_cycle_day
    group by v.target_player_id
  )
  select target_player_id, c
  into v_vote_target, v_vote_count
  from tally
  order by c desc, random()
  limit 1;

  -- Eliminator consensus from Tracebreaker actions
  with elim_tally as (
    select a.target_player_id, count(*)::int as c
    from public.actions a
    join public.game_players gp
      on gp.game_id = a.game_id and gp.user_id = a.actor_id and gp.team = 'eliminators' and gp.is_alive = true
    where a.game_id = p_game_id
      and a.cycle_day = p_cycle_day
      and a.role_key = 'tracebreaker'
      and a.target_player_id is not null
    group by a.target_player_id
  )
  select target_player_id, c
  into v_elim_target, v_elim_count
  from elim_tally
  order by c desc, random()
  limit 1;

  -- Signal guard protection
  select a.target_player_id
    into v_guard_target
  from public.actions a
  where a.game_id = p_game_id
    and a.cycle_day = p_cycle_day
    and a.role_key = 'signal_guard'
    and a.target_player_id is not null
  order by random()
  limit 1;

  if v_elim_target is not null and v_elim_target = v_guard_target then
    v_summary := v_summary || 'Signal Guard blocked an elimination. ';
    v_elim_target := null;
  end if;

  if v_vote_target is not null then
    update public.game_players
    set is_alive = false, is_spectator = true, eliminated_day = p_cycle_day
    where game_id = p_game_id and user_id = v_vote_target and is_alive = true;

    if found then
      v_eliminated_ids := array_append(v_eliminated_ids, v_vote_target);
    end if;
  end if;

  if v_elim_target is not null then
    select not gp.is_alive into v_already_dead
    from public.game_players gp
    where gp.game_id = p_game_id and gp.user_id = v_elim_target;

    if coalesce(v_already_dead, false) is false then
      update public.game_players
      set is_alive = false, is_spectator = true, eliminated_day = p_cycle_day
      where game_id = p_game_id and user_id = v_elim_target and is_alive = true;
      if found then
        v_eliminated_ids := array_append(v_eliminated_ids, v_elim_target);
      end if;
    end if;
  end if;

  -- Echo Analyst replay
  for v_actor in
    select a.actor_id, nullif(a.payload->>'note', '') as note_text
    from public.actions a
    where a.game_id = p_game_id and a.cycle_day = p_cycle_day and a.role_key = 'echo_analyst'
  loop
    if v_actor.note_text is not null then
      select m.content
      into v_candidate_message
      from public.messages m
      where m.game_id = p_game_id
        and m.cycle_day = greatest(1, p_cycle_day - 1)
        and m.id::text = v_actor.note_text
      limit 1;

      if v_candidate_message is not null then
        insert into public.messages (game_id, cycle_day, visibility, content, is_anonymous, metadata)
        values (
          p_game_id,
          p_cycle_day,
          'public',
          '[Echo Replay] ' || left(v_candidate_message, 250),
          true,
          jsonb_build_object('event', 'echo_replay')
        );
      end if;
    end if;
  end loop;

  -- Pattern Diver metadata clue
  for v_actor in
    select a.actor_id
    from public.actions a
    where a.game_id = p_game_id and a.cycle_day = p_cycle_day and a.role_key = 'pattern_diver'
  loop
    select m.sender_id, count(*)::int
      into v_top_sender, v_top_count
    from public.messages m
    where m.game_id = p_game_id
      and m.cycle_day = greatest(1, p_cycle_day - 1)
      and m.sender_id is not null
      and m.visibility = 'public'
    group by m.sender_id
    order by count(*) desc
    limit 1;

    insert into public.messages (game_id, cycle_day, visibility, target_user_id, content, metadata)
    values (
      p_game_id,
      p_cycle_day,
      'whisper',
      v_actor.actor_id,
      case
        when v_top_sender is null then 'Pattern Diver clue: no strong message cluster from yesterday.'
        else 'Pattern Diver clue: one player dominated discussion traffic yesterday.'
      end,
      jsonb_build_object('event', 'pattern_diver_clue', 'top_sender_id', v_top_sender, 'count', v_top_count)
    );
  end loop;

  -- Apply role-based message effects for next discussion
  insert into public.message_effects (game_id, cycle_day, effect_type, actor_id, target_player_id, expires_day)
  select a.game_id, a.cycle_day, 'silence', a.actor_id, a.target_player_id, p_cycle_day + 1
  from public.actions a
  where a.game_id = p_game_id
    and a.cycle_day = p_cycle_day
    and a.role_key = 'silencer'
    and a.target_player_id is not null;

  insert into public.message_effects (game_id, cycle_day, effect_type, actor_id, spoof_sender_id, expires_day)
  select a.game_id, a.cycle_day, 'mimic', a.actor_id, a.target_player_id, p_cycle_day + 1
  from public.actions a
  where a.game_id = p_game_id
    and a.cycle_day = p_cycle_day
    and a.role_key = 'mimic'
    and a.target_player_id is not null;

  -- Time Leaker partial tally broadcast
  if exists (
    select 1 from public.actions a
    where a.game_id = p_game_id
      and a.cycle_day = p_cycle_day
      and a.role_key = 'time_leaker'
  ) then
    insert into public.messages (game_id, cycle_day, visibility, content, metadata)
    values (
      p_game_id,
      p_cycle_day,
      'system',
      'Time leak: vote momentum concentrated on one or two players.',
      jsonb_build_object('event', 'time_leak')
    );
  end if;

  select
    count(*) filter (where team = 'investigators' and is_alive = true and is_spectator = false),
    count(*) filter (where team = 'eliminators' and is_alive = true and is_spectator = false)
    into v_invest_alive, v_elim_alive
  from public.game_players
  where game_id = p_game_id;

  if v_elim_alive = 0 then
    v_winner := 'investigators';
  elsif v_elim_alive >= greatest(v_invest_alive, 1) then
    v_winner := 'eliminators';
  else
    v_winner := null;
  end if;

  if v_winner is not null then
    update public.games
    set status = 'finished',
        winner_team = v_winner,
        ended_at = now()
    where id = p_game_id;

    update public.profiles p
    set games_played = p.games_played + 1
    where p.id in (
      select gp.user_id from public.game_players gp where gp.game_id = p_game_id and gp.team is not null
    );

    update public.profiles p
    set wins = p.wins + 1
    where p.id in (
      select gp.user_id
      from public.game_players gp
      where gp.game_id = p_game_id
        and gp.team = v_winner
        and gp.team is not null
    );
  end if;

  if array_length(v_eliminated_ids, 1) is null then
    v_summary := v_summary || 'No elimination this cycle.';
  else
    v_summary := v_summary || 'Players eliminated this cycle: ' || array_length(v_eliminated_ids, 1)::text || '.';
  end if;

  return jsonb_build_object(
    'eliminated_ids', coalesce(v_eliminated_ids, '{}'),
    'winner_team', v_winner,
    'summary', v_summary,
    'vote_target', v_vote_target,
    'vote_count', v_vote_count,
    'elim_target', v_elim_target,
    'elim_count', v_elim_count
  );
end;
$$;

grant execute on function public.resolve_voting_day(uuid, integer) to authenticated, service_role;

create or replace function public.advance_phase(p_game_id uuid)
returns public.daily_cycles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games;
  v_cycle public.daily_cycles;
  v_result jsonb := '{}'::jsonb;
  v_new_day integer;
begin
  if auth.role() <> 'service_role' and auth.uid() is distinct from (select host_id from public.games where id = p_game_id) then
    raise exception 'Only host can advance phase';
  end if;

  select * into v_game from public.games where id = p_game_id for update;
  if not found then
    raise exception 'Game not found';
  end if;
  if v_game.status <> 'active' then
    raise exception 'Game must be active to advance';
  end if;

  select *
    into v_cycle
  from public.daily_cycles
  where game_id = p_game_id
  order by day_number desc
  limit 1
  for update;

  if not found then
    raise exception 'Daily cycle missing';
  end if;

  if v_cycle.phase = 'action' then
    update public.daily_cycles
    set phase = 'discussion',
        starts_at = now(),
        ends_at = now() + interval '12 hours',
        metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('next_phase', 'discussion')
    where id = v_cycle.id;

    insert into public.messages (game_id, cycle_day, visibility, content, metadata)
    values (p_game_id, v_cycle.day_number, 'system', 'Action phase closed. Discussion is now open.', jsonb_build_object('event', 'discussion_open'));

  elsif v_cycle.phase = 'discussion' then
    update public.daily_cycles
    set phase = 'voting',
        starts_at = now(),
        ends_at = now() + interval '20 minutes',
        metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('next_phase', 'voting')
    where id = v_cycle.id;

    insert into public.messages (game_id, cycle_day, visibility, content, metadata)
    values (p_game_id, v_cycle.day_number, 'system', 'Voting phase is now open. Cast your elimination vote.', jsonb_build_object('event', 'voting_open'));

  elsif v_cycle.phase = 'voting' then
    v_result := public.resolve_voting_day(p_game_id, v_cycle.day_number);

    update public.daily_cycles
    set phase = 'results',
        starts_at = now(),
        ends_at = now() + interval '10 minutes',
        resolved_at = now(),
        metadata = coalesce(metadata, '{}'::jsonb) || v_result || jsonb_build_object('next_phase', 'results')
    where id = v_cycle.id;

    insert into public.messages (game_id, cycle_day, visibility, content, metadata)
    values (
      p_game_id,
      v_cycle.day_number,
      'system',
      coalesce(v_result->>'summary', 'Results resolved.'),
      jsonb_build_object('event', 'results_ready')
    );

  elsif v_cycle.phase = 'results' then
    if (select status from public.games where id = p_game_id) = 'finished' then
      return (select c from public.daily_cycles c where c.id = v_cycle.id);
    end if;

    v_new_day := v_cycle.day_number + 1;
    update public.games set day_number = v_new_day where id = p_game_id;

    insert into public.daily_cycles (game_id, day_number, phase, starts_at, ends_at, metadata)
    values (p_game_id, v_new_day, 'action', now(), now() + interval '8 hours', jsonb_build_object('next_phase', 'action'));

    insert into public.messages (game_id, cycle_day, visibility, content, metadata)
    values (
      p_game_id,
      v_new_day,
      'system',
      'New day started. Submit your action before the timer expires.',
      jsonb_build_object('event', 'day_start')
    );
  end if;

  return (
    select c
    from public.daily_cycles c
    where c.game_id = p_game_id
    order by c.day_number desc
    limit 1
  );
end;
$$;

grant execute on function public.advance_phase(uuid) to authenticated, service_role;

-- Row-level security
alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.game_players enable row level security;
alter table public.daily_cycles enable row level security;
alter table public.actions enable row level security;
alter table public.votes enable row level security;
alter table public.messages enable row level security;
alter table public.message_effects enable row level security;
alter table public.friendships enable row level security;
alter table public.roles enable row level security;

drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all" on public.profiles
for select to authenticated
using (true);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
for update to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
for insert to authenticated
with check (auth.uid() = id);

drop policy if exists "roles_read_for_users" on public.roles;
create policy "roles_read_for_users" on public.roles
for select to authenticated
using (true);

drop policy if exists "games_member_read" on public.games;
create policy "games_member_read" on public.games
for select to authenticated
using (public.is_game_member(id, auth.uid()) or host_id = auth.uid() or status = 'lobby');

drop policy if exists "games_host_insert" on public.games;
create policy "games_host_insert" on public.games
for insert to authenticated
with check (host_id = auth.uid());

drop policy if exists "games_host_update" on public.games;
create policy "games_host_update" on public.games
for update to authenticated
using (host_id = auth.uid())
with check (host_id = auth.uid());

drop policy if exists "game_players_member_read" on public.game_players;
create policy "game_players_member_read" on public.game_players
for select to authenticated
using (
  public.is_game_member(game_id, auth.uid())
  or exists (select 1 from public.games g where g.id = game_players.game_id and g.status = 'lobby')
);

drop policy if exists "game_players_insert_self" on public.game_players;
create policy "game_players_insert_self" on public.game_players
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "game_players_update_self_or_host" on public.game_players;
create policy "game_players_update_self_or_host" on public.game_players
for update to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.games g
    where g.id = game_players.game_id and g.host_id = auth.uid()
  )
)
with check (
  user_id = auth.uid()
  or exists (
    select 1 from public.games g
    where g.id = game_players.game_id and g.host_id = auth.uid()
  )
);

drop policy if exists "cycles_member_read" on public.daily_cycles;
create policy "cycles_member_read" on public.daily_cycles
for select to authenticated
using (public.is_game_member(game_id, auth.uid()));

drop policy if exists "actions_member_read" on public.actions;
create policy "actions_member_read" on public.actions
for select to authenticated
using (public.is_game_member(game_id, auth.uid()));

drop policy if exists "actions_actor_write" on public.actions;
create policy "actions_actor_write" on public.actions
for insert to authenticated
with check (actor_id = auth.uid() and public.is_game_member(game_id, auth.uid()));

drop policy if exists "actions_actor_update" on public.actions;
create policy "actions_actor_update" on public.actions
for update to authenticated
using (actor_id = auth.uid())
with check (actor_id = auth.uid());

drop policy if exists "votes_member_read" on public.votes;
create policy "votes_member_read" on public.votes
for select to authenticated
using (public.is_game_member(game_id, auth.uid()));

drop policy if exists "votes_actor_write" on public.votes;
create policy "votes_actor_write" on public.votes
for insert to authenticated
with check (voter_id = auth.uid() and public.is_game_member(game_id, auth.uid()));

drop policy if exists "votes_actor_update" on public.votes;
create policy "votes_actor_update" on public.votes
for update to authenticated
using (voter_id = auth.uid())
with check (voter_id = auth.uid());

drop policy if exists "messages_member_read" on public.messages;
create policy "messages_member_read" on public.messages
for select to authenticated
using (
  public.is_game_member(game_id, auth.uid())
  and (
    visibility in ('public', 'system')
    or sender_id = auth.uid()
    or target_user_id = auth.uid()
    or (
      visibility = 'spectator'
      and exists (
        select 1
        from public.game_players gp
        where gp.game_id = messages.game_id
          and gp.user_id = auth.uid()
          and (gp.is_spectator = true or gp.is_alive = false)
      )
    )
  )
);

drop policy if exists "messages_member_write" on public.messages;
create policy "messages_member_write" on public.messages
for insert to authenticated
with check (
  public.is_game_member(game_id, auth.uid())
  and sender_id = auth.uid()
);

drop policy if exists "effects_member_read" on public.message_effects;
create policy "effects_member_read" on public.message_effects
for select to authenticated
using (public.is_game_member(game_id, auth.uid()));

drop policy if exists "effects_actor_update" on public.message_effects;
create policy "effects_actor_update" on public.message_effects
for update to authenticated
using (actor_id = auth.uid())
with check (actor_id = auth.uid());

drop policy if exists "friends_member_read" on public.friendships;
create policy "friends_member_read" on public.friendships
for select to authenticated
using (user_id = auth.uid() or friend_id = auth.uid());

drop policy if exists "friends_member_write" on public.friendships;
create policy "friends_member_write" on public.friendships
for insert to authenticated
with check (user_id = auth.uid());

-- Realtime tables
alter table public.messages replica identity full;
alter table public.game_players replica identity full;
alter table public.daily_cycles replica identity full;
alter table public.votes replica identity full;
alter table public.games replica identity full;
alter table public.message_effects replica identity full;

do $$
begin
  begin
    alter publication supabase_realtime add table public.messages;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.game_players;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.daily_cycles;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.votes;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.games;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.message_effects;
  exception when duplicate_object then null;
  end;
end $$;
