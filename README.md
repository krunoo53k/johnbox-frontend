# JohnCube frontend

JohnCube is a Jackbox-style party game platform. One person hosts on a TV or
laptop, everyone else joins from their phones with a four-letter room code.
No installs, no accounts — the code is the only gate.

This repo is the frontend: an Angular SPA with a neon karaoke-bar look. The
game server lives in [johnbox-backend](https://github.com/krunoo53k/johnbox-backend)
(.NET 10, SignalR).

![JohnCube home screen](docs/screenshots/01-home.png)

## The games

**Fake Out** — five rounds. Everyone writes an answer to a fill-in-the-blank
prompt. The server slips in one real answer; everything else is a lie. Vote
for the real one: +10 points if you find it, +5 for every vote your fake
picks up.

**Who Would Say That?** — one round per player. The Star writes the real
answer, everyone else writes decoys. Players vote on which answer came from
the Star, and the Star doesn't get to vote.

## See it in play

![Lobby with room code and player roster](docs/screenshots/02-lobby.png)

The room code goes up big so phones can join. The host picks a game and
starts.

![Host screen during an answer phase](docs/screenshots/03-game-host.png)

The big screen shows the prompt, the timer, and who has submitted.

<table>
  <tr>
    <td><img src="docs/screenshots/04-answer-phone.png" width="280" alt="Answer input on a phone"></td>
    <td><img src="docs/screenshots/05-vote-phone.png" width="280" alt="Voting cards on a phone"></td>
  </tr>
</table>

Phones are controllers: write an answer, then vote for the one you think
is real.

![Round results with standings and revealed answers](docs/screenshots/06-results.png)

Results show who wrote what, what it scored, and the real answer.

![Game over screen with final standings](docs/screenshots/07-gameover.png)

After five rounds: final standings. Play Again puts everyone back in the
lobby.

## Running it

The frontend needs the backend running too. The backend listens on port
5295, the dev server on 4203.

```bash
# Terminal 1: backend (sibling repo, needs .NET 10 SDK)
git clone https://github.com/krunoo53k/johnbox-backend
cd johnbox-backend
dotnet run --project src/JohnCube.Api

# Terminal 2: frontend (Node 22.22 or later)
npm install
ng serve --port 4203 --host 0.0.0.0
```

Open http://localhost:4203, type a name, and hit Create Room. To play from
other devices, start the backend with `--urls http://0.0.0.0:5295` and point
`src/environments/environment.ts` at your machine's LAN IP.

Build and tests:

```bash
ng build      # production build
ng test       # unit tests
npm run e2e   # Playwright end-to-end; starts its own backend and frontend
```

## Under the hood

- Angular 22, standalone components, zoneless change detection. All game
  state flows through signals, so SignalR events update the UI without
  Zone.js.
- Angular Material as the component baseline, restyled by a SCSS "Karaoke
  Bar" design system: velvet, brass, neon.
- SignalR with stateful reconnect (a .NET 10 server feature). A phone that
  locks its screen reconnects and keeps its seat — the server buffers events
  during short disconnects.
- Hub payloads are validated with valibot at the connection boundary
  (`src/app/services/hub-contract.ts`), against the same contract the backend
  pins in its tests. A renamed field fails validation there instead of
  surfacing as `undefined` deep inside game state.
- REST is used for exactly two things: creating a room and checking that one
  exists. All game traffic is SignalR.

## Repo map

```
src/app/
  app/        screens: home, lobby, game, score-round, game-over
  services/   hub connection, room REST, game state (signals), wire contract
  shared/     room-code-input, answer-input, vote-card, player-list,
              score-display, waiting-panel
  guards/     host + auth route guards
  models/     wire and domain types
```

## Docs

- [SPEC.md](./SPEC.md) — the full frontend spec: flows, hub contract, styling
  rules
- [PRODUCT.md](./PRODUCT.md) — product notes and the redesign brief
- [AGENTS.md](./AGENTS.md) — conventions and constraints for coding agents