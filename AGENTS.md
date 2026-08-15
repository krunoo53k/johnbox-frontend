# AGENTS.md — JohnCube Frontend

This file is read by the coding agent (OpenCode + local Qwen) before every task.
It exists because the local model's training data predates .NET 10 (GA Nov 11, 2025)
entirely — this is not a "slightly outdated" gap, .NET 10 simply does not exist in
its training set. Treat Section 3 as load-bearing, not optional context.

If you (the agent) are about to write code that contradicts Section 3, stop and
re-read it. Old habits (e.g. `services.AddSignalR()` with no reconnect config,
manual `[ApiController]` + attribute validation, `Task<IActionResult>` everywhere)
are not wrong, they're just not what this project wants.

---

## 1. Project one-liner

JohnCube is a Jackbox-style party game platform. One host client (TV/big screen)
displays shared game state; N player clients (phones) submit input via a joined
room code. This repo is the **Angular frontend** — it talks to the backend via
SignalR (real-time game) and REST (room setup). The backend repo is at
`johnbox-backend/`.

## 2. Stack (pinned)

- **Angular 22** (latest stable), TypeScript 5.9+, `strict` mode on
- **Angular Material 22** for all UI components (M3 theming with prebuilt dark themes)
- **@microsoft/signalr** 8.x for the SignalR client connection
- **RxJS** 7.x for reactive streams (where it simplifies things; signals preferred for component state)
- **No backend** — this is a pure SPA. The backend lives in the sibling `johnbox-backend/` repo.
- **No SSR / Angular Universal** — local dev tool, static file serving target.

## 3. Knowledge-gap cheat sheet (.NET 10 / C# 14 / ASP.NET Core 10)

Do NOT pattern-match these to older equivalents. Use as written:

- **SDK/csproj**: `<TargetFramework>net10.0</TargetFramework>`. Nullable and
  implicit usings on by default in new projects — don't re-add boilerplate.
- **SignalR stateful reconnect** — use this, it's the whole reason a phone that
  locks its screen for 10 seconds doesn't get kicked from the room:
  ```csharp
  builder.Services.AddSignalR().AddHubOptions<GameHub>(o => { });
  app.MapHub<GameHub>("/hub/game").AllowStatefulReconnects();
  ```
  Client side needs `withStatefulReconnect: true` in the connection builder.
  Reconnect only works if the client lands back on the **same server process**
  — irrelevant for our single-instance deployment, but note it in SPEC.md as a
  constraint if we ever scale horizontally (would need a backplane, e.g. Redis).
- **Minimal API validation**: use `[ValidatableType]` + `builder.Services
  .AddValidation()` instead of hand-rolled `if (string.IsNullOrEmpty(...))`
  guard clauses in endpoint bodies. Validation is now first-class in Minimal APIs.
- **C# 14 extension members**: prefer `extension` blocks over static extension
  methods when adding behavior to a type (e.g. helpers on `GameRoom`), when it
  reads more naturally as instance-like syntax. Don't force it everywhere.
- **C# 14 field-backed properties** (`field` keyword): use for properties needing
  light validation/transformation without a manually declared backing field.
- **OpenAPI 3.1** is the default doc format now (nullable is expressed via a
  `type` array including `null`, not `nullable: true`). Only relevant if we add
  an OpenAPI doc for the REST endpoints — don't assume OpenAPI 3.0 shapes.
- **Do not** invent APIs you're not sure about. If a method name feels like it
  "should" exist but you can't recall the exact ASP.NET Core 10 signature, say so
  in a comment (`// TODO: verify signature`) rather than guessing confidently.

## 4. Repo structure (target)

```
/JohnBox/
  /johnbox-backend        # .NET backend (separate repo, not in scope here)
  /johnbox-frontend       # Angular SPA (this repo)
    /src
      /app
        /components
          home.component.ts        — Landing: create room / join room
          lobby.component.ts       — Lobby: host manages, players wait
          game.component.ts        — Active game: submit answers, vote
          game-over.component.ts   — Final scores
        /services
          hub.service.ts           — SignalR connection, reconnection, group management
          room.service.ts          — REST + SignalR coordination (room lifecycle)
          game-state.service.ts    — Shared reactive state (signals + RxJS)
        /models
          hub-models.ts            — TypeScript types matching hub payloads
          rest-models.ts           — TypeScript types matching REST payloads
        /shared
          room-code-input.component.ts  — 4-char code input with validation
          player-list.component.ts      — Player roster display
          answer-input.component.ts     — Text input for answers
          voting-card.component.ts      — Card for voting on answers
          score-display.component.ts    — Score table/list
        /guards
          host.guard.ts            — Validates sessionStorage host token for /host/* routes
          auth.guard.ts            — Validates room code + active connection
        app.routes.ts
        app.config.ts
        app.component.ts
      /assets
      /styles.scss
    /public                        — Static assets (favicon, etc.)
    angular.json
    package.json
    tsconfig.json
```

## 5. Component file structure

Angular standalone components MUST use three separate files — never inline templates or styles:

- `{name}.component.ts` — TypeScript logic only (no `template:` or `styles:` properties)
- `{name}.component.html` — Template only
- `{name}.component.scss` — Styles only (never `.css`)

The `@Component` decorator uses `templateUrl` and `styleUrls`:

```typescript
@Component({
  selector: 'jc-home',
  standalone: true,
  imports: [RoomCodeInputComponent],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss']
})
```

**Never** use inline `template: \`...\`` or `styles: [\`...\`]` — not for small components, not ever.
This rule exists because:
- Consistency across all components (no mixed patterns)
- `.scss` files enable SCSS variables, nesting, and mixins properly
- Separate files are easier to search, version-control, and maintain
- `ng generate component` creates these files correctly — use the CLI, don't hand-edit

When generating new components, always use:
```bash
ng generate component <feature>/<component-name> --standalone --skip-tests
```

## 6. SignalR client patterns (the part worth getting right)

### 6.1 Connection setup (Client-Side)

The TypeScript SignalR client enables stateful reconnects via the `withUrl` options
object — there is NO `.withStatefulReconnect()` builder method on the TS client.
Stateful reconnect is configured inside the URL options:

```typescript
this.connection = new HubConnectionBuilder()
  .withUrl(`${this.hubUrl}/hub/game`, {
    skipNegotiation: true,
    transport: HttpTransportType.WebSockets,
    useStatefulReconnect: true // Opt-in to .NET 10 stateful buffering
  })
  .withAutomaticReconnect()
  .build();
```

- `useStatefulReconnect: true` in the URL options enables the server-side reconnect
  buffer (matches `AllowStatefulReconnects()` on the server). The TS client
  automatically detects and negotiates this capability.
- `withAutomaticReconnect()` is a fallback for reconnects that outlast the stateful
  buffer (e.g. phone locked for a minute). Both layers matter — they solve different
  failure durations.

### 6.2 Reconnection handling

On reconnect, the client must re-join the room using the persisted `Player.Id`.
The hub service must:
1. Listen for `reconnect` events on the connection.
2. Call `JoinRoom(code, playerName, existingPlayerId)` with the saved `playerId`.
3. Update local state to reflect the restored connection.

The backend handles the rest — it re-associates the new SignalR connection with
the same player identity and preserves their score/position.

### 6.3 Clean up subscriptions

Subscribe to events in `ngOnInit`, clean up in `ngOnDestroy`. Use the Angular-native
`takeUntilDestroyed()` operator from `@angular/core/rxjs-interop` — no manual
`Subject` boilerplate needed:

```typescript
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

this.connection.on('playerJoined', (data) => { ... });

this.gameStateService.players$.pipe(takeUntilDestroyed()).subscribe(players => {
  this.playerList = players;
});
```

`takeUntilDestroyed()` must be called in an injection context (constructor, `ngOnInit`,
or a component lifecycle hook). If calling from outside an injection context, pass the
`DestroyRef` explicitly: `takeUntilDestroyed(this.destroyRef)`.

Never leave SignalR event handlers dangling — they cause memory leaks and stale state
updates.

### 6.4 Zoneless change detection constraint

The app uses `provideZonelessChangeDetection()` (configured in `app.config.ts`).
This means **SignalR callbacks run outside of Zone.js tracking** — Angular will
NOT automatically detect changes from hub events.

**Critical rule:** All UI updates from SignalR events must go through Angular
Signals (via `GameStateService`). Components that read signals will update
automatically, even in zoneless mode.

**Never bind raw RxJS stream values directly to templates** unless using the
`async` pipe or transforming them to Signals using `toSignal()`:

```typescript
// WRONG — raw RxJS in template, won't trigger CD in zoneless mode
<ng-container *ngIf="hubService.state$ | async">...</ng-container>

// RIGHT — transformed to signal in service, component reads signal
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

## 7. Wire contract layer — source of truth (read before touching any hub event)

Every SignalR payload is **validated at the hub boundary** before it reaches
game state. This is the single place wire shapes and normalization live:

- **`src/app/services/hub-contract.ts`** — valibot schemas (exact wire shape
  of each event) + mappers (wire → internal domain types). `hub.ts` handlers
  do `v.parse(Schema, raw)` → `map(wire)` → `gameState.onX(internal)`. A
  backend field rename fails loudly here (named field) instead of a silent
  `undefined.find()` deep in `GameStateService`.
- The backend pins the same shapes in
  **`../johnbox-backend/tests/.../HubContractTests.cs`** — the authoritative
  wire contract. Read it for exact field names.

Rules when adding or changing a hub event:

1. **Never hand-write an inline payload type in a `conn.on(...)` handler.**
   Add/change events only via `hub-contract.ts` (schema + mapper).
   `GameStateService` methods take internal domain types, never raw wire
   shapes.
2. **The schema must match the backend's exact camelCase field names.**
   Source of truth: `../johnbox-backend/tests/.../HubContractTests.cs`.
   Unsure of a field name? **Read that test — do not guess.** Guessing is
   how we got `finalScores` vs `scores`, `answerId` vs `id`, and a phantom
   `submitVote`.
3. **Normalization lives ONLY in the mappers** (`scores`→`FinalScore`,
   wire `id`/`authorId` → internal `id`/`playerId`). Keep the two answer
   shapes DISTINCT: `VotingStarted.answers` is anonymized (`{id, text}`
   only); `RoundResults.answers` is full (`{id, text, isReal, authorId}`).
   Never collapse them into one schema.
4. **`submitVote` is NOT a hub method.** Voting goes through `submitInput`
   with a `{ vote: answerId }` payload (the backend's single `SubmitInput`
   handles both text and votes). Do not call or document a `submitVote`
   method.
5. **If a payload is `undefined`/unexpected at runtime, inspect the actual
   wire shape** (the contract test, or the `[hub] <event> contract
   violation` console line) **before changing code.** Do not rename a field
   on a guess.
6. **SPEC.md §4 documents semantics and timing, not exact field shapes.** For
   exact fields, read `hub-contract.ts` (and the backend
   `HubContractTests`).

## 8. Concurrency rules (frontend perspective)

The frontend is **never authoritative** — it reflects what the server tells it.
This means:

- **No optimistic UI updates** for game state changes. Always wait for the server
  broadcast before updating the view.
- **Input deduplication**: if the user taps "submit" twice in quick succession,
  the second call should be ignored (the backend will reject it, but don't spam
  the network).
- **Race between submit + phase change**: if a player submits and the round ends
  simultaneously, the backend sends `RoundResults` followed by `RoomPhaseChanged`.
  The frontend must handle these in order — don't show results then jump back to
  a lobby screen because the phase change arrived out of order.

## 9. Commands

```bash
ng serve --port 4203 --host 0.0.0.0
ng build
ng test
```

Every task that touches a component must include or update tests in the matching
spec file (unless `--skip-tests` was used, in which case update tests in the
next logical commit). Every task that touches the hub contract (event names,
payload shapes) must update SPEC.md §4 in the same change.

## 10. Things not to do without being asked

- Don't add authentication/authorization — v1 trusts room codes as the only gate.
- Don't add a second mini-game beyond "Fake Out" unless asked.
- Don't rename SignalR event names — they're defined by the backend contract
  (SPEC.md §5 in the backend repo).
- Don't introduce a backend API — all communication goes through the existing
  SignalR hub and REST endpoints.
- Don't add HttpClient for game logic — only use it for the two REST endpoints
  (room creation, room existence check). All game traffic is SignalR.
- Don't use `HttpClientModule` — Angular 22 provides `provideHttpClient()` in
  `app.config.ts`.
- Don't add SSR / Angular Universal — this is a local dev tool.
- Don't use `ngx-markdown` — not needed for a game UI.

## 11. Component naming convention

Angular 21+ standalone components MUST use `.component.ts` suffix (e.g.,
`home.component.ts`, NOT `home.ts`). Using the wrong name causes:
- Template resolution errors (`NG2008`) because Angular can't find the matching
  template file
- Import path mismatches in routes and parent components
- Build succeeds but runtime navigation fails silently showing "Loading..."

Always use `ng generate component <feature>/<component-name> --standalone --skip-tests`.
Never create component files manually.

## 12. Angular Material configuration

- Use the prebuilt dark theme in `src/styles.scss` (`@use '@angular/material/prebuilt-themes/indigo-pink.css'`)
- Custom SCSS overrides go in `src/styles.scss` only
- Use Material component classes (`mat-mdc-*`, `mdc-*`) over raw styling
- Consistent component usage (`mat-flat-button`, `mat-stroked-button`, `mat-snack-bar`) over raw HTML
- Buttons: `<button mat-flat-button>` for primary actions, `<button mat-stroked-button>` for secondary/tertiary actions
- Snackbars: inject `MatSnackBar` via DI, call `.open(message, action, { duration, panelClass })`
- Dialogs: configure defaults via `MAT_DIALOG_DEFAULT_OPTIONS` in `app.config.ts`
- Date adapter: use `provideNativeDateAdapter()` for zoneless compatibility
- No `provideAnimationsAsync()` needed — Material v22 uses CSS-based animations by default
- Do NOT use `@angular/animations` — it is deprecated in v22
- Do NOT import `MatButtonModule` etc. — always import standalone components (e.g. `MatButton from '@angular/material/button'`)

## 13. Zero-Error Policy

- Run `ng build` after every logical change.
- Build must produce **zero errors** before committing.
- Warnings acceptable only for deprecations.
- Never commit a broken build.

## 14. Git workflow

- Atomic commits: one concern per commit.
- Branch naming: `feat/<feature-name>`, `fix/<bug-name>`, `chore/<task-name>`.
- Force push only on feature branches after confirming state.
- Commit messages must be imperative: "fix: [description]" or "feat: [description]".

## 15. Tool usage

Use the native file tools — never shell out to `cat`, `echo`, `printf`, or `tee` for file I/O.

- **`write`** — create new files or overwrite existing ones. Always use this instead of `cat > file << 'EOF'`.
- **`edit`** — modify existing files with precise text replacement. Always use this instead of `sed`, `awk`, or `cat` for in-place edits.
- **`read`** — read file contents. Always use this instead of `cat`, `head`, `tail`, or `less`.
- **`bash`** — reserved for commands that must execute (builds, tests, git, npm, process management, network calls). Never use bash to create, write, or edit files.

Violation example (DO NOT DO):
```bash
cat > /tmp/foo.ts << 'EOF'
// ...
EOF
```

Correct approach:
```typescript
write('/tmp/foo.ts', '// ...')
```
