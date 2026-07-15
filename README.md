# JohnCube Frontend

JohnCube is a Jackbox-style party game platform. This Angular SPA serves as the
frontend — one host client (TV/big screen) displays shared game state; N player
clients (phones) submit input via a joined room code.

## Tech Stack

- **Angular 22** (latest stable) with standalone components
- **PrimeNG 21+** (Lara Dark theme) for all UI components
- **SignalR** for real-time game state sync
- **TypeScript 5.9+** with strict mode

## Development

```bash
# Start dev server
ng serve --port 4203 --host 0.0.0.0

# Build for production
ng build

# Run tests
ng test
```

## Architecture

```
/src
  /app
    /components        — Page components (home, lobby, game, game-over)
    /services          — SignalR hub service, room REST service, game state
    /models            — TypeScript types for hub and REST payloads
    /shared            — Reusable UI components
    /guards            — Route guards (host, auth)
```

## Communication

- **SignalR** (`/hub/game`) — all real-time game traffic (player joins, answers,
  votes, phase changes, scores)
- **REST** — room creation and room existence checks

## SignalR Reconnect

The app uses stateful reconnect (`.NET 10` server feature). Phones that lock their
screens for extended periods will automatically reconnect without losing their
session — the server buffers events during brief disconnects.

## Project Structure

See [AGENTS.md](./AGENTS.md) for detailed conventions, patterns, and knowledge-gap
cheat sheets for the .NET 10 backend.
