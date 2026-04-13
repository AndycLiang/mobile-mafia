# Daily Deduction Messenger (Expo + Supabase MVP)

Real-time social deduction mobile app with daily cycles, hidden roles, and chat-first gameplay.

## Stack

- Frontend: Expo React Native + TypeScript
- Backend: Supabase (Postgres, Auth, Realtime, Edge Functions)
- State management: Zustand
- Navigation: React Navigation (native stack)

## Why Zustand

Zustand was chosen over React Context because this app has multiple high-frequency realtime slices (messages, players, cycle, votes, effects). Zustand keeps updates scoped to subscribed selectors, which reduces unnecessary re-renders in chat-heavy screens and keeps UI smooth on mobile.

## Project Structure

```text
.
├─ App.tsx
├─ src
│  ├─ components
│  │  ├─ AppTextInput.tsx
│  │  ├─ ChatComposer.tsx
│  │  ├─ ChatMessageBubble.tsx
│  │  ├─ LoadingOverlay.tsx
│  │  ├─ PhaseTimerBar.tsx
│  │  ├─ PlayerRow.tsx
│  │  ├─ PrimaryButton.tsx
│  │  └─ Screen.tsx
│  ├─ hooks
│  │  ├─ useAuthBootstrap.ts
│  │  ├─ useCountdown.ts
│  │  ├─ useNotifications.ts
│  │  └─ useRealtimeGame.ts
│  ├─ navigation
│  │  ├─ RootNavigator.tsx
│  │  └─ types.ts
│  ├─ screens
│  │  ├─ AuthScreen.tsx
│  │  ├─ GameScreen.tsx
│  │  ├─ HomeScreen.tsx
│  │  ├─ LobbyScreen.tsx
│  │  ├─ ProfileScreen.tsx
│  │  ├─ ResultsScreen.tsx
│  │  └─ VotingScreen.tsx
│  ├─ services
│  │  ├─ authService.ts
│  │  ├─ chatService.ts
│  │  ├─ gameService.ts
│  │  ├─ roleDefinitions.ts
│  │  └─ supabase.ts
│  ├─ store
│  │  ├─ useGameStore.ts
│  │  └─ useSessionStore.ts
│  ├─ theme
│  │  └─ colors.ts
│  └─ types
│     └─ game.ts
└─ supabase
   ├─ migrations
   │  └─ 20260413_init.sql
   └─ functions
      └─ resolve-day
         └─ index.ts
```

## Supabase Setup

1. Install Supabase CLI (Windows PowerShell):
   - `npm install -g supabase`
   - Verify: `supabase --version`
   - If global install is blocked, use `npx supabase --version` and prefix all commands below with `npx`.
2. Install Docker Desktop and make sure it is running (needed for local Supabase services).
3. Install Deno + VS Code Deno extension if you work on Edge Functions in-editor (prevents import/type errors in `supabase/functions`).
4. Create a Supabase project.
5. Initialize/login/link:
   - `supabase login`
   - `supabase link --project-ref YOUR_PROJECT_REF`
6. Run schema migration:
   - `supabase db push` (or paste `supabase/migrations/20260413_init.sql` in SQL editor).
7. Deploy edge function:
   - `supabase functions deploy resolve-day`
8. Ensure Auth email provider is enabled.
9. Create `.env` from the example and fill values:
   - `cp .env.example .env` (macOS/Linux) or `Copy-Item .env.example .env` (PowerShell)

```bash
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

## Run App

```bash
npm install
npm run typecheck
npm run start
```

Then open in Expo Go on iOS/Android.

## Core Gameplay Loop

1. Host creates lobby (6–10 players), players join via invite code.
2. Players ready up.
3. Host starts game (`start_game` SQL function assigns hidden roles).
4. Daily phase progression:
   - `action` -> `discussion` -> `voting` -> `results` -> next day
5. Host or scheduler calls `advance_phase` (or edge function `resolve-day`) to progress loop and resolve outcomes.
6. Win condition is calculated server-side in SQL.

## Client vs Server Responsibilities

Client:
- Authentication UI and session lifecycle
- Realtime chat rendering and optimistic message UI
- Action/vote submission interfaces
- Phase timers and role/action UX

Server (Supabase SQL/Edge):
- Hidden role assignment (`start_game`)
- Phase transitions (`advance_phase`)
- Action + vote resolution (`resolve_voting_day`)
- Eliminations, role effects, win conditions
- Realtime fan-out via Postgres changes

## Bonus Features Included

- Push notifications setup hook (`expo-notifications`)
- Private whisper message mode
- Spectator chat channel for eliminated players
- Basic friend relationship model (`friendships` table + profile screen list)
