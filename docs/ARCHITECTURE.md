# Architecture Notes

## Realtime Channels

`useRealtimeGame` subscribes to:

- `messages` (new chat/system content)
- `game_players` (ready/alive/role changes)
- `daily_cycles` (phase/day changes)
- `votes` (vote tallies)
- `games` (status / winner updates)
- `message_effects` (silence/mimic effect updates via cycle refresh)

## Role Design (Original)

- `Echo Analyst` (Investigators): replay one prior-day message anonymously.
- `Pattern Diver` (Investigators): receives private metadata clue about message volume.
- `Signal Guard` (Investigators): protects one target from eliminator attack.
- `Silencer` (Eliminators): obfuscates one player’s public messages.
- `Mimic` (Eliminators): next public message appears as selected player.
- `Tracebreaker` (Eliminators): nominates elimination target for bad-team consensus.
- `Time Leaker` (Chaos): leaks partial vote momentum.

## Daily Resolution Logic

`resolve_voting_day(game_id, cycle_day)` handles:

1. Aggregate public votes (candidate elimination)
2. Aggregate eliminator `tracebreaker` actions (second elimination lane)
3. Apply `signal_guard` protection
4. Apply ability side effects:
   - echo replay
   - pattern clue DM
   - silence and mimic records in `message_effects`
   - time leak system message
5. Evaluate win conditions:
   - Investigators win when eliminators alive = 0
   - Eliminators win when eliminators alive >= investigators alive
6. Write summary metadata to cycle result

## Scheduler Option

For true daily automation, schedule an HTTP trigger to call `resolve-day` edge function for each active game. Example options:

- Supabase cron + pg_net trigger
- External scheduler (GitHub Actions, Cloudflare Cron, etc.)
