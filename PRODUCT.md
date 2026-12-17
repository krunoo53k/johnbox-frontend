# Product

<!-- impeccable:product-schema 1 -->

> Note: written without an interview round (question form timed out).
> Facts marked *(inferred)* come from repo evidence (AGENTS.md, SPEC.md,
> code) plus the user's redesign brief, not direct confirmation.

## Platform

web

## Users

A group of friends/family gathered for a party game night *(inferred from
AGENTS.md: "Jackbox-style party game platform", same-room local tool)*.
Two roles in one codebase:

- **Host** — one person on a TV / big screen / laptop. Creates the room,
  picks the game type, starts rounds, advances scores, plays again.
  Needs to be readable from across a room *(inferred)*.
- **Players** — everyone else, each on their own phone, joined by a 4-char
  room code. Primary input surface: thumb-reachable answer boxes, vote cards,
  waiting states *(inferred from mobile-first 360px requirement in SPEC.md §10)*.

No accounts, no login. The room code is the only gate (SPEC.md §13).

## Product Purpose

JohnCube is a Jackbox-style party game platform: one shared screen shows the
game state, players submit answers and vote from their phones, scores update
live. Success = a group in one room having fun, fast rounds, zero setup
beyond "enter this code".

The user's explicit brief for the current redesign: it must look and feel
**fun and inviting** — "I don't think it looks all that fun." The current
plain dark-card UI fails this bar; that judgment is the redesign's goal.

## Positioning

No-install party games: nothing to download, nothing to sign up for. Host
opens a page, players type a 4-letter code on their phones, and the room is
live in seconds. The differentiator vs. board/party apps is the
TV-plus-phones split and instant room codes.

## Operating Context

- One room, one session: room codes are short-lived (janitor timeout closes
  empty rooms), games run ~5 rounds.
- Deployment target: local dev tool, static file serving, single backend
  instance (AGENTS.md §1, SPEC.md). Hash-based routing.
- Both games are word/party games played with prompts:
  - **Fake Out** — everyone writes an answer to a question; some are real,
    players vote on which are real.
  - **Who Would Say That?** — one player (the "Star") writes an answer to a
    prompt; everyone else guesses who said it. The Star doesn't vote.
- Voice already in the product is playful/informal ("Hey, you need a
  name!!!", snackbars with exclamation marks).

## Capabilities and Constraints

- Confirmed flows: create room → lobby (roster, game-type pick, start) →
  submit answers → vote → round results (5s auto-advance for host, manual
  "Next Round") → game over → play again / leave.
- Two mini-games: Fake Out, Who Would Say That? (Star role).
- Real-time via SignalR with stateful reconnect; phone screen-lock must not
  kick players. Frontend is never authoritative; no optimistic UI.
- Zoneless change detection: all UI state via Angular signals.
- E2E tests pin these test IDs — redesign must keep them:
  `name-input`, `create-room`, `join-room`, `room-code-input`, `room-code`,
  `game-type-fakeout`, `game-type-wwst`, `start-game`, `answer-input`,
  `submit-answer`, `vote-card`, `score-round`, `next-round`, `play-again`.
- Angular Material is the project's declared component base (AGENTS.md §12);
  confirmed by user: keep Material as the baseline, rewrite its look freely
  wherever needed ("You can keep the Material as a baseline, rewrite whenever
  needed").
- AGENTS.md constraints still binding: no auth, no new backend APIs, no
  second game beyond the two, separate .ts/.html/.scss files, `ng build`
  zero errors.
- Undecided: whether the product name "JohnCube" stays *(inferred: kept —
  it's the app title; user did not answer)*.

## Brand Commitments

- Name: JohnCube (kept; index.html title).
- No logo, mascot, color system, or font assets exist yet — visual world is
  open to design *(inferred from repo: no brand assets in `public/`)*.
- Binding goal from the user: inviting, fun, party energy. Not corporate,
  not sterile, not "developer tooling".

## Evidence on Hand

- SPEC.md (frontend spec, v1 + updates) — flows, hub contract, styling rules.
- AGENTS.md — stack pins, conventions, don't-do list.
- Working app with two mini-games and e2e happy-path tests
  (`e2e/happy-path.spec.ts`, `e2e/who-would-say-that.spec.ts`).
- No brand assets, no screenshots of intended look, no testimonials.
  Nothing to fabricate from.

## Product Principles

1. **Instant to play.** From opening the page to in-game must feel like
   seconds, not setup. Room codes stay big and obvious.
2. **The room is the game.** Shared-screen moments (roster filling up,
   reveals, scores) should feel like events, not table updates.
3. **Phones are controllers.** Player UI is thumb-first, one decision at a
   time, readable in a dim living room.
4. **Fun is the feature.** Energy, color, and motion serve the party feeling;
   if a screen is boring, it's wrong.
5. **Never fake the game.** No optimistic state, no invented data — the UI
   reflects exactly what the server says, and waits honestly when waiting.