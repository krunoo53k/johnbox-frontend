# SPEC.md — JohnCube Frontend Specification (v1)

## 1. Goal

Angular SPA for the JohnCube party game platform. The frontend is the **only
client** — host (TV) and player (phone) share the same codebase, differentiated
by role and UI layout, not by separate apps. The app connects to the backend
SignalR hub (`/hub/game`) for real-time game state and uses two REST endpoints
for room lifecycle setup.

v1 scope: one mini-game ("Fake Out"), full play loop from room creation to
game-over scores.

## 2. Architecture overview

```
┌─────────────────────────────────────────────────────┐
│                    Angular SPA                      │
│                                                     │
│  ┌──────────┐  ┌──────────────┐  ┌───────────────┐ │
│  │  Routes  │  │  Components  │  │   Services    │ │
│  │          │  │              │  │               │ │
│  │ Home     │  │  Lobby       │  │ HubService    │ │
│  │ Lobby    │  │  Game        │  │ (SignalR)     │ │
│  │ Game     │  │  GameOver    │  │               │ │
│  │ GameOver │  │              │  │ RoomService   │ │
│  └──────────┘  │  Shared:     │  │ (REST)        │ │
│                │  RoomCodeInput│  │               │ │
│                │  PlayerList  │  │ GameStateSvc  │ │
│                │  AnswerInput │  │ (signals)     │ │
│                │  VoteCard    │  │               │ │
│                │  ScoreBoard  │  │               │ │
│                └──────────────┘  └───────────────┘ │
└─────────────────────────────────────────────────────┘
         │ SignalR (bidirectional)          │ REST (thin)
         ▼                                  ▼
┌─────────────────────────────────────────────────────┐
│              Backend: /hub/game                     │
│              /api/rooms (POST, GET exists)          │
└─────────────────────────────────────────────────────┘
```

- **HubService** — single responsibility: maintain the `HubConnection`, handle
  reconnect, subscribe to events, expose a typed event stream.
- **RoomService** — REST calls for room creation/existence checks. Coordinates
  with HubService to join rooms.
- **GameStateService** — reactive state holder (Angular signals + RxJS). All
  components read from this; nothing talks to the hub directly.
- **Components** — presentational. They subscribe to `GameStateService` and
  call service methods for user actions.

## 3. Pages and routes

| Route | Component | Role | Description |
|---|---|---|---|
| `/` | `home.component.ts` | Both | Landing page: "Create Room" or "Join Room" with 4-char code input |
| `/host/lobby/:code` | `lobby.component.ts` | Host only | Host sees "Start Game" button + player list. |
| `/host/game/:code` | `game.component.ts` | Host only | Active game view. Host sees round info + player list + vote tally. |
| `/lobby/:code` | `lobby.component.ts` | Players | Players see waiting screen + their name. |
| `/game/:code` | `game.component.ts` | Players | Players see answer input or voting cards. |
| `/host/score/:code` | `score-round.component.ts` | Host only | Inter-round score review. Shows ranked scores with per-round deltas, round answers, 5s countdown timer. Host sees "Next Round" button. |
| `/score/:code` | `score-round.component.ts` | Players | Inter-round score review. Same as host view but without "Next Round" button. Auto-navigates back to game after timer expires or host advances. |
| `/game-over/:code` | `game-over.component.ts` | Both | Final scores, "Play Again" button (host only). |
| `**` | (redirect to `/`) | All | Catch-all redirect. |

**Host vs Player routes:** Host routes are prefixed with `/host/` to make them bookmarkable and refresh-safe. The `HostGuard` checks `sessionStorage` for `host_${code}` before allowing entry. Player routes (`/lobby/:code`, `/game/:code`) have no guard — any player can join.

Routing uses `HashLocationStrategy` (hash-based) for static file serving.

## 4. SignalR hub contract (client-side view)

All communication goes through `/hub/game`. The `HubService` manages the
connection. The hub URL is configurable (default: same origin + `/hub/game`).

### 4.1 Connection setup

```typescript
// HubService constructor
this.connection = new HubConnectionBuilder()
  .withUrl(`${this.hubUrl}/hub/game`, {
    skipNegotiation: true,
    transport: HttpTransportType.WebSockets,
    useStatefulReconnect: true // Opt-in to .NET 10 stateful buffering
  })
  .withAutomaticReconnect({
    // Fallback retry for reconnects that outlast the stateful buffer
    // (e.g. phone locked for >30s). Matches the server's grace period.
    nextRetryDelayInMilliseconds: retryContext => {
      if (retryContext.previousRetryCount === 0) return 2000;
      return 4000;
    }
  })
  .build();
```

Key points:
- `useStatefulReconnect: true` inside the `withUrl` options enables the server-side
  reconnect buffer (matches `AllowStatefulReconnects()` on the server). Messages
  sent during the brief reconnect window are buffered and replayed. **There is NO
  `.withStatefulReconnect()` builder method on the TypeScript client** — it is
  configured entirely through the URL options object.
- `withAutomaticReconnect()` is a fallback for longer disconnects. Both layers
  are needed — they solve different failure durations.
- `skipNegotiation: true` + `HttpTransportType.WebSockets` — we know the server
  supports WebSockets directly (ASP.NET Core 10 default), skip the
  negotiate->SSE->WebSocket upgrade dance.
- `Player.Id` is persisted in `localStorage` under a **room-scoped key** (`room_${code}_playerId`) so it survives page reloads and reconnects within the same room. On reconnect, it's sent with `JoinRoom` so the server re-associates the connection with the same player.
- **Critical:** Never store a single global `playerId` in `localStorage`. If a player finishes a game in Room A7XB on Friday and joins Room B9QZ on Saturday, a global ID would cause the backend to look for a stale player identity. Always scope to the room code.

### 4.1.1 Zoneless change detection and SignalR execution context

The app uses `provideZonelessChangeDetection()`. This means **SignalR callbacks
run outside of Zone.js tracking** — Angular will NOT automatically detect changes
from hub events.

**Critical:** All UI-bound values in `GameStateService` must be Angular Signals
(`signal()`, `computed()`). When SignalR event handlers update those signals,
Angular automatically flags the affected components for change detection, even in
zoneless mode. This eliminates the historical need for `NgZone.run()` wrappers.

```typescript
// HubService — SignalR callback updates signals, CD happens automatically
private onPlayerJoined(data: { playerId: string; name: string }): void {
  this.gameStateService.onPlayerJoined(data); // signal.set() triggers CD
}

// WRONG — raw RxJS in template, won't trigger CD in zoneless mode
<ng-container *ngIf="hubService.state$ | async">...</ng-container>

// RIGHT — component reads a signal, CD fires automatically
<ng-container *ngIf="gameStateService.isConnected()">...</ng-container>
```

In zoneless + OnPush mode:
- Signal updates (`signal.set()`, `signal.update()`) **do** trigger CD — this is
  why `GameStateService` using signals works flawlessly.
- RxJS observables do NOT trigger CD — prefer signals or `async` pipe for
  observable-driven updates.
- `ChangeDetectorRef.markForCheck()` and `detectChanges()` are no-ops in zoneless
  mode. Do not use them.
- Never use `*ngIf` with a method call (e.g., `*ngIf="isReady()"`). Always use a
  signal or `@Input()` property. Method calls in templates are not tracked by
  OnPush and will not trigger updates.

### 4.2 Client → Server (hub methods)

| Method | Params | When called |
|---|---|---|
| `registerAsHost` | `code: string` | Host clicks "Create Room" on landing page (after REST room creation). |
| `joinRoom` | `code: string, playerName: string, existingPlayerId?: string` | Player enters room code + name. `existingPlayerId` is populated on reconnect. |
| `startGame` | `code: string` | Host clicks "Start Game" in lobby (only when ≥ 2 players joined). |
| `submitInput` | `code: string, payload: { text: string }` | Player submits an answer during the Submitting phase. |
| `submitVote` | `code: string, payload: { vote: string }` | Player votes during the Voting phase. `vote` is the `answerId` of the chosen answer (not playerId — answers are anonymized during voting). |
| `advanceRound` | `code: string` | Host clicks "Next Round" on the score page, or timer expires. Transitions from `RoundResults` to next round or `GameOver`. |
| `leaveRoom` | `code: string` | Player clicks "Leave Room" button. |

### 4.3 Server → Client (group broadcasts)

The server broadcasts to `Clients.Group(code)` for room-scoped events. The
`HubService` subscribes to these and pushes updates to `GameStateService`.

| Event | Payload | When |
|---|---|---|
| `playerJoined` | `{ playerId: string, name: string }` | A player joins or reconnects. |
| `playerLeft` | `{ playerId: string }` | A player explicitly leaves or grace period expires. |
| `playerConnectionChanged` | `{ playerId: string, state: "Connected" \| "Disconnected" \| "Left" }` | Player disconnects (grace timer starts) or reconnects. |
| `roomPhaseChanged` | `{ phase: string }` | Any phase transition. Values: `"Lobby"`, `"Starting"`, `"InRound"`, `"RoundResults"`, `"GameOver"`. |
| `roundStarted` | `{ roundNumber: number, prompt: string, promptCategory: string }` | A new round begins (Submitting phase). |
| `timerTick` | `{ secondsRemaining: number, totalSeconds: number }` | Server-side countdown tick during Submitting and Voting phases. Sent every 1 second. Frontend uses this for progress bars/countdown displays. |
| `votingStarted` | `{ answers: { answerId: string, text: string }[], roundNumber: number }` | After all submissions in, server shuffles answers and strips all playerId fields. Broadcasts anonymized answers for voting. **This is a separate event from `roundResults` — it contains NO player identity information to prevent cheating.** |
| `roundResults` | `{ answers: { answerId: string, text: string, playerId: string }[], roundNumber: number, scores: { playerId: string, score: number }[] }` | After all votes in, server resolves scores and reveals the full breakdown: which answer was real (playerId), who wrote what, who voted for what, and updated scores. |
| `gameOver` | `{ finalScores: { playerId: string, name: string, score: number }[], totalRounds: number }` | All rounds complete. |
| `error` | `{ code: string, message: string }` | Action rejected (sent to single caller via `Clients.Caller`). |

### 4.4 Reconnect flow

When the connection reconnects (either stateful reconnect buffer or the
automatic reconnect fallback):

1. `HubService` detects the reconnect event on the `HubConnection`.
2. If the player was already in a room (has `roomCode` + `playerId` stored),
   call `joinRoom(code, playerName, existingPlayerId)`.
3. The server re-associates the new connection with the existing player.
4. Server broadcasts `playerJoined` again — `GameStateService` deduplicates
   (checks if player already exists in the roster).
5. If the game was mid-round, the server replays the current state from the
   reconnect buffer (stateful reconnect) or sends the latest `roomPhaseChanged`
   + `roundStarted` (automatic reconnect).

**Critical:** The frontend must never assume a player is "gone" just because
their connection dropped. `playerConnectionChanged` with state `Disconnected`
means "give them 30 seconds." Only `playerLeft` or `playerConnectionChanged`
with state `Left` means the player is actually out.

## 5. Room lifecycle (frontend view)

```
Home Page                          Lobby                          Game                       Score Review                    Game Over
───────                          ─────                          ────                       ──────────                    ─────────

[Create Room] ─────────────────► [Room code generated]      [Round N: prompt shown]      ─────► [Scores + answers]      [Final scores displayed]
                                   │                          │                            │         (5s countdown)            ▲
[Join Room] ──► [Enter code] ──► [Waiting for host] ───────► [Submit answer] ──────────► [Vote on answer] ───────────────┘
                                   │                          │                            │
                                   └──► [Players join] ─────► [Round results] ───────────┘
                                   │
                            [Host clicks Start Game]
```

### 5.1 Home page flow

1. User arrives at `/`.
2. Two options: "Create Room" or "Join Room".
3. **Create Room:**
   - Call `POST /api/rooms` → get `{ code: "K7QX" }`.
   - Navigate to `/host/lobby/K7QX` (host route).
   - `HubService` connects and calls `registerAsHost("K7QX")`.
   - `GameStateService` updates phase to `Lobby`, host flag = true.
   - **Persist host identity:** save `{ code, playerId }` to `sessionStorage` under `host_${code}` so a page refresh on the TV can restore host state.
4. **Join Room:**
   - User enters a 4-char room code via `RoomCodeInput`.
   - Call `GET /api/rooms/{code}/exists` to validate (prevents silent hub failure).
   - If exists and phase is `Lobby`: navigate to `/lobby/{code}`.
   - If 404: show error toast.
   - If phase is not `Lobby`: show "Game in progress" error (no late joins in v1).
   - `HubService` connects and calls `joinRoom(code, playerName)` (or with
     `existingPlayerId` if reconnecting).
   - `GameStateService` updates phase to `Lobby`, host flag = false.

### 5.1.1 Host refresh recovery

If the host's TV refreshes mid-game, the app must restore host state from `sessionStorage` rather than prompting for a player name. The routing guard checks:

```typescript
// In the route guard or OnInit for /host/lobby/:code
const stored = sessionStorage.getItem(`host_${routeParams.code}`);
if (stored) {
  const { code, playerId } = JSON.parse(stored);
  // Connect hub, call registerAsHost(code) with stored playerId
  // GameStateService restores isHost = true
}
```

**Never rely solely on memory for host state.** `sessionStorage` (not `localStorage`) is scoped to the tab session and auto-clears when the tab closes — perfect for host identity.

### 5.2 Lobby flow

- Host sees: player list, "Start Game" button (enabled when ≥ 2 players),
  room code display.
- Players see: their name, "Waiting for host..." message, player list.
- `roomPhaseChanged` to `Starting` → transition to game view.

### 5.3 Game flow (per round)

Each round has sub-phases managed by the game state in `GameStateService`:

1. **Submitting** (`roundStarted` event):
    - All participants (host and players) see a text input + submit button.
    - Host also sees a submitter count (X / Y submitted).
    - `timerTick` events begin — countdown display starts.
    - Any participant calls `submitInput({ text })`.
    - Round completes when all participants submit OR timer expires (server-side).

2. **Voting** (`votingStarted` event):
    - Server shuffles all answers, strips all `playerId` fields, assigns opaque `answerId` values.
    - All participants see anonymized answers as cards with `answerId` labels.
    - `timerTick` events continue — countdown display continues.
    - Any participant selects one answer by its `answerId` and calls `submitVote({ vote: answerId })`.
    - Round completes when all participants vote (server-side).

3. **Scoring & Reveal** (`roundResults` event):
    - Server calculates points: +1 for picking the real answer, +1 for each
      vote a fake answer receives.
    - `roundResults` event sent with full breakdown: each answer now has its
      `playerId` revealed (who wrote it), who voted for what, and updated scores.
    - `GameStateService.onRoundResults()` stores the round data in `currentRoundData`
      and appends to `roundHistory`.
    - Phase transitions to `RoundResults`.

4. **Score Review Page**:
    - Frontend navigates to `/score/:code` (players) or `/host/score/:code` (host).
    - Score page displays:
      - Ranked player scores with cumulative totals and per-round point deltas
      - Round answers with author names, point values, and REAL badge
      - 5-second countdown timer bar
    - Host sees "Next Round" button to advance immediately.
    - Timer expires after 5 seconds → auto-advances (calls `advanceRound`).
    - Host clicks "Next Round" → calls `advanceRound(code)` hub method.
    - Backend transitions to next round (`InRound`) or `GameOver`.
    - Frontend navigates back to game component on `InRound` phase, or to game-over on `GameOver`.

5. **Next round or Game Over**:
    - After N rounds (default 5), `gameOver` event fires.
    - Navigate to `/game-over/{code}`.
    - Host sees "Play Again" button → resets room, back to lobby.

### 5.4 Game Over flow

- All players see final scores sorted by score (descending).
- Host sees "Play Again" button (calls `startGame` again, resets round state).
- Any player can "Leave Room" (calls `leaveRoom`, navigates to home).

## 6. Domain model (TypeScript types)

These mirror the backend domain types exactly. They live in `src/app/models/`.

```typescript
// Player state as seen by the frontend
interface Player {
  id: string;           // Guid — stable across reconnects
  name: string;
  isHost: boolean;
  score: number;
  state: 'Connected' | 'Disconnected' | 'Left';
  hasSubmitted: boolean; // per-round tracking
}

// Room state — the single source of truth for game UI
interface GameRoom {
  code: string;         // 4-char code (A-Z, 2-9)
  hostPlayerId: string;
  phase: RoomPhase;
  players: Map<string, Player>; // keyed by playerId
  currentRound: number; // 1-indexed
  totalRounds: number;  // from game config (default 5)
  currentPrompt?: string;
  currentCategory?: string;
}

type RoomPhase = 'Lobby' | 'Starting' | 'InRound' | 'RoundResults' | 'GameOver';

// Sub-phase within a round (managed by GameStateService, not sent by server)
type RoundSubPhase = 'Submitting' | 'Voting' | 'Scoring';

// Round data from roundStarted event
interface RoundData {
  roundNumber: number;
  prompt: string;
  promptCategory: string;
}

// Answers in votingStarted (anonymized — no playerId)
interface VotingAnswer {
  answerId: string;    // opaque ID assigned by server, never reveals author
  text: string;
}

// Answers in roundResults (revealed — playerId exposed after voting completes)
interface AnswerEntry {
  answerId: string;    // same ID from votingStarted
  text: string;
  playerId: string;    // who wrote this answer (or "" for real prompt answer) — ONLY in roundResults
}

// Error from server
interface ServerError {
  code: string;
  message: string;
}

// Final scores
interface FinalScore {
  playerId: string;
  name: string;
  score: number;
}
```

### 6.1 Derived state (computed signals)

Dependent values must use `computed()` to avoid redundant template calculations
and to batch signal updates. Key derived signals:

```typescript
// Computed from phase + players — used to gate the "Start Game" button
readonly canStartGame = computed(() =>
  this.phase() === 'Lobby' &&
  this.connectedPlayers().length >= 2
);

// Count of players who have submitted this round
readonly submitterCount = computed(() =>
  this.players().filter(p => p.hasSubmitted).length
);

// Count of players who have voted this round
readonly voterCount = computed(() =>
  this.players().filter(p => p.hasVoted).length
);

// Whether the current round is complete (all submitted or all voted)
readonly isRoundComplete = computed(() => {
  const subPhase = this.roundSubPhase();
  if (subPhase === 'Submitting') return this.submitterCount() >= this.connectedPlayers().length;
  if (subPhase === 'Voting') return this.voterCount() >= this.connectedPlayers().length;
  return false;
});

// Players who are currently connected (not Disconnected or Left)
readonly connectedPlayers = computed(() =>
  this.players().filter(p => p.state === 'Connected')
);
```

Rules for derived state:
- **Never** duplicate computed logic in multiple components — always go through
  `GameStateService.computed()` properties.
- **Never** use `setInterval` or manual polling in components to check state —
  rely on signal updates from the hub.
- `computed()` values are memoized — they only recalculate when their
  dependencies change. This is critical for performance on phone browsers.

## 7. State management

`GameStateService` is a singleton service that holds all game state as Angular
signals. It is populated exclusively by `HubService` event handlers.

```typescript
@Injectable({ providedIn: 'root' })
export class GameStateService {
  // Core state
  readonly roomCode = signal<string | null>(null);
  readonly phase = signal<RoomPhase>('Lobby');
  readonly players = signal<Player[]>([]);
  readonly currentRound = signal(0);
  readonly totalRounds = signal(5);

  // Per-round data
  readonly currentPrompt = signal<string | null>(null);
  readonly currentCategory = signal<string | null>(null);
  readonly answers = signal<AnswerEntry[]>([]);
  readonly scores = signal<Record<string, number>>({});
  readonly roundSubPhase = signal<RoundSubPhase>('Submitting');

  // Round results data (for score page)
  readonly currentRoundData = signal<RoundHistoryEntry | null>(null);
  readonly roundHistory = signal<RoundHistoryEntry[]>([]);

  // Timer state (from timerTick events)
  readonly timerSecondsRemaining = signal(0);
  readonly timerTotalSeconds = signal(0);

  // Connection state
  readonly isConnected = signal(false);
  readonly error = signal<ServerError | null>(null);
  readonly isHost = signal(false);

  // Derived state
  readonly currentPlayerNameMap = computed(() => {
    const map = new Map<string, string>();
    for (const p of this.players()) { map.set(p.id, p.name); }
    return map;
  });

  // Methods for actions
  submitAnswer(text: string): void { ... }
  submitVote(playerId: string): void { ... }
  leaveRoom(): void { ... }
  startGame(): void { ... }

  // Internal: called by HubService event handlers
  private onPlayerJoined(data: { playerId: string; name: string }): void { ... }
  private onPlayerLeft(data: { playerId: string }): void { ... }
  private onPhaseChanged(data: { phase: RoomPhase }): void { ... }
  private onRoundStarted(data: RoundData): void { ... }
  private onRoundResults(data: { answers: AnswerEntry[]; scores: Record<string, number>; roundNumber: number }): void { ... }
  private onGameOver(data: { finalScores: FinalScore[]; totalRounds: number }): void { ... }
  private onError(data: ServerError): void { ... }
}

interface RoundHistoryEntry {
  round: number;
  scores: Record<string, number>;
  answers: AnswerEntry[];
}
```

Rules:
- **Never** mutate state directly in components. Always go through
  `GameStateService`.
- **Never** update state from multiple sources. `HubService` is the only
  writer; `GameStateService` methods are the only other writers.
- Use `computed()` for derived state (e.g., `submitterCount`, `voterCount`,
  `isRoundComplete`).
- Player list is sorted by score descending in the view layer, not in the
  service.

## 8. REST endpoints

Only two REST endpoints are used. Everything else is SignalR.

| Method | Path | Purpose | Response |
|---|---|---|---|
| `POST` | `/api/rooms` | Create a room | `{ code: string }` — 201 |
| `GET` | `/api/rooms/{code}/exists` | Validate room exists | `{ exists: boolean, phase: string }` — 200 or 404 |
| `GET` | `/healthz` | Liveness probe | 200 (not used by frontend) |

The REST calls are made by `RoomService`. In Angular 22+, use `httpResource()`
from `@angular/common/http` instead of manual `HttpClient` subscriptions. This
gives signal-native loading/error/value state that binds directly in templates
without `.subscribe()` boilerplate:

```typescript
// RoomService — Angular 22+ style with httpResource
private readonly http = inject(HttpClient);

createRoom(code: string) {
  return httpResource(() => ({
    url: '/api/rooms',
    method: 'POST',
    body: { code },
    headers: { 'Content-Type': 'application/json' }
  }), {
    initialValue: null
  });
}

roomExists(code: string) {
  return httpResource(() => ({
    url: `/api/rooms/${code}/exists`,
    method: 'GET'
  }), {
    initialValue: null
  });
}
```

Template usage is trivial — no subscription management:

```html
<ng-container *ngIf="existsResource.value as response">
  <div *ngIf="response.exists">Room found, phase: {{ response.phase }}</div>
  <div *ngIf="!response.exists">Room not found</div>
</ng-container>
<ng-container *ngIf="existsResource.loading">Checking...</ng-container>
<ng-container *ngIf="existsResource.hasError">Error checking room</ng-container>
```

The `httpResource` approach is preferred over RxJS for these simple fire-and-forget
or one-shot queries because:
- Loading/error/value state is already in signals — no `async` pipe needed.
- No subscription leaks — the resource auto-cleans when the component is destroyed.
- Template bindings are declarative — no `.subscribe()` in `ngOnInit`.

## 9. Shared components

### 9.1 RoomCodeInput

4-character uppercase input with live validation. Accepts A-Z and 2-9 only.
Auto-uppercase. Auto-advances cursor between characters.

Props:
- `(codeChange)`: emits the current code string as it's typed.
- `[disabled]`: disables input (e.g. while REST call is in flight).

### 9.2 PlayerList

Roster display. Shows each player's name, score (if game started), and
connection state indicator (green dot = Connected, yellow = Disconnected,
red = Left).

Props:
- `[players]`: `Player[]` array.
- `[showScores]`: boolean, default false (hidden in lobby).

### 9.3 AnswerInput

Text input + submit button for the Submitting phase.

Props:
- `[disabled]`: disables while submitting.
- `(submit)`: emits the text value.

### 9.4 VoteCard

Card representing one answer during the Voting phase. Shows the answer text
and a "Vote" button.

Props:
- `[answer]`: `AnswerEntry` object.
- `[isSelected]`: boolean, highlights the selected answer.
- `(vote)`: emits the `playerId` of the answer.

### 9.5 ScoreDisplay

Table or list showing players sorted by score (descending). Shows name, score,
and rank (1st, 2nd, etc.).

Props:
- `[scores]`: `FinalScore[]` array (already sorted).
- `[showRank]`: boolean, default true.

## 10. Styling conventions

- **Theme:** Prebuilt Material dark theme (indigo-pink, configured in `src/styles.scss`).
- **Utility classes:** use Material's built-in styling classes (`mdc-*`, `mat-mdc-*`) over raw CSS.
- **Custom styles:** only in `src/styles.scss`. No inline styles in components.
- **Responsive:** mobile-first. The app must work on phone screens (360px
  width) and desktop/TV (1280px+).
- **Font:** system font stack (no custom fonts in v1).
- **Dark theme:** all surfaces use Material's M3 dark color tokens,
  text uses Material's on-surface color for contrast.

### 10.1 Change detection (Zoneless + OnPush)

Angular 22 supports zoneless change detection. Configure it in `app.config.ts`:

```typescript
import { ApplicationConfig } from '@angular/core';
import { provideZonelessChangeDetection } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    // ... other providers
  ]
};
```

**Critical:** When using zoneless, components are **OnPush by default**. This
means:
- Components only update when `@Input()` references change.
- Signal updates (`signal.set()`, `signal.update()`) **do** trigger change
  detection even in zoneless mode — this is why `GameStateService` using signals
  works flawlessly with OnPush.
- RxJS observables do NOT trigger change detection in zoneless mode — prefer
  signals or `async` pipe for observable-driven updates.
- `ChangeDetectorRef.markForCheck()` and `detectChanges()` are no-ops in
  zoneless mode. Do not use them.

**Component template rule:** In zoneless + OnPush mode, never use `*ngIf` with
a method call (e.g., `*ngIf="isReady()"`). Always use a signal or `@Input()`
property. Method calls in templates are not tracked by OnPush and will not
trigger updates.

### 10.2 TypeScript / SignalR client compatibility

- The `@microsoft/signalr` 8.x package works with TypeScript 5.9+ and Angular 22.
- Set `target: "ES2022"` in `tsconfig.json` (Angular CLI default in v22). This
  is required for `@microsoft/signalr`'s modern JS features (fetch API,
  AbortController, ReadableStream).
- Set `lib: ["ES2022", "DOM", "DOM.Iterable"]` in `tsconfig.json`.
- Do NOT set `target` to `ES2020` or lower — the SignalR client will fail at
  runtime with `TypeError: fetch is not a function` on older phones.
- `moduleResolution: "bundler"` (Angular CLI default) is the correct setting.
  Do not use `node16` unless you have `"type": "module"` in `package.json`.

## 11. Error handling

- **Server errors** (via `error` event): show a Material snackbar.
  Do not crash or navigate away.
- **Connection lost:** `GameStateService` sets `isConnected = false`. Components
  show a "Reconnecting..." banner. On reconnect, `isConnected = true` and the
  banner disappears.
- **REST failures:** room existence check returns 404 → show "Room not found"
  error on the home page. Room creation fails → show error toast, stay on home.
- **No silent failures:** every SignalR event handler must have a catch block
  that logs to console and sets the error signal.

## 12. Testing plan

### Unit tests (xUnit via Angular's test framework)

- **HubService:** mock `HubConnection`, verify method calls (`registerAsHost`,
  `joinRoom`, `submitInput`) fire on the correct events. Test reconnect logic
  — verify `joinRoom` is called with `existingPlayerId` on reconnect.
- **GameStateService:** test that each server event correctly updates the
  corresponding signals. Test deduplication of `playerJoined` (same player
  reconnecting). Test phase transitions.
- **RoomService:** mock `HttpClient`, verify REST calls and error handling.
- **Components:** test template bindings, event emission, and signal
  subscriptions. Test `RoomCodeInput` validation logic.

### Integration tests

- Full play loop: create room → 3 players join → start game → submit → vote →
  results → game over. Verify all components render correctly at each phase.
- Reconnect: disconnect a player mid-round, reconnect with same `playerId`,
  verify state is preserved.

## 13. Things not to do without being asked

- Don't add authentication/authorization — v1 trusts room codes.
- Don't add a second mini-game beyond "Fake Out".
- Don't rename SignalR event or method names — they're defined by the backend
  contract (§4 above).
- Don't introduce a backend API — all communication goes through the existing
  SignalR hub and REST endpoints.
- Don't add SSR / Angular Universal — this is a local dev tool.
- Don't use `HttpClientModule` — use `provideHttpClient()` in `app.config.ts`.

## 14. Out of scope for v1

- Spectator mode — only connected players see the game.
- Multiple mini-games — only "Fake Out".
- Persistent room state across page reloads (beyond SignalR reconnect).
- Admin tooling for prompt management.
- Leaderboards or persistent stats.
- Voice chat or audio feedback.
- Custom branding or theming — Material dark theme is the only theme.

## 15. Definition of done for "frontend v1"

- [ ] Home page: create room (REST + SignalR) and join room (REST check + SignalR).
- [ ] Lobby page: host sees player list + start button; players see waiting screen.
- [ ] Game page: submit answers, vote on answers, see round results.
- [ ] Game Over page: final scores, play again (host), leave room (any player).
- [ ] Reconnect: brief disconnects are transparent; longer disconnects restore
      player state via `JoinRoom` with `existingPlayerId`.
- [ ] Error handling: server errors shown as toasts, connection lost banner,
      room not found error on home page.
- [ ] Responsive: works on 360px (phone) and 1280px+ (desktop/TV) viewports.
- [ ] Build passes with zero errors (`ng build`).
- [ ] All component tests pass (`ng test`).
