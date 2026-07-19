import { Injectable, signal, computed, inject } from '@angular/core';
import {
  RoomPhase,
  RoundSubPhase,
  ConnectionState,
  Player,
  RoundData,
  AnswerEntry,
  ServerError,
  FinalScore,
  LobbyStatePayload
} from '../models/hub-types';

export interface RoundHistoryEntry {
  round: number;
  scores: Record<string, number>;
  answers: AnswerEntry[];
}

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

  // Round results data for score page
  readonly currentRoundData = signal<RoundHistoryEntry | null>(null);
  readonly roundHistory = signal<RoundHistoryEntry[]>([]);

  // Timer state
  readonly timerSecondsRemaining = signal(0);
  readonly timerTotalSeconds = signal(0);

  // Connection state
  readonly isConnected = signal(false);
  readonly error = signal<ServerError | null>(null);
  readonly isHost = signal(false);

  // Player name (for current player)
  readonly playerName = signal<string>('');
  readonly playerId = signal<string>('');

  // Temporary identity tracker for self-resolution after hub registration
  readonly pendingName = signal<string>('');
  readonly pendingIsHost = signal<boolean>(false);

  // Derived state
  readonly connectedPlayers = computed(() =>
    this.players().filter(p => p.state === 'Connected')
  );

  readonly canStartGame = computed(() =>
    this.phase() === 'Lobby' &&
    this.connectedPlayers().length >= 2
  );

  readonly submitterCount = computed(() =>
    this.players().filter(p => p.hasSubmitted).length
  );

  readonly voterCount = computed(() =>
    this.players().filter(p => p.hasVoted).length
  );

  readonly isRoundComplete = computed(() => {
    const subPhase = this.roundSubPhase();
    if (subPhase === 'Submitting') return this.submitterCount() >= this.connectedPlayers().length;
    if (subPhase === 'Voting') return this.voterCount() >= this.connectedPlayers().length;
    return false;
  });

  readonly currentPlayer = computed(() => {
    const id = this.playerId();
    return this.players().find(p => p.id === id) ?? null;
  });

  readonly currentPlayerNameMap = computed(() => {
    const map = new Map<string, string>();
    for (const p of this.players()) {
      map.set(p.id, p.name);
    }
    return map;
  });

  // Called by HubService event handlers
  setRoomCode(code: string): void {
    this.roomCode.set(code);
  }

  setPlayerInfo(id: string, name: string): void {
    this.playerId.set(id);
    this.playerName.set(name);
  }

  setPlayerName(name: string): void {
    this.playerName.set(name);
  }

  setPendingIdentity(name: string, isHost: boolean): void {
    this.pendingName.set(name);
    this.pendingIsHost.set(isHost);
  }

  clearPendingIdentity(): void {
    this.pendingName.set('');
    this.pendingIsHost.set(false);
  }

  setConnected(connected: boolean): void {
    this.isConnected.set(connected);
  }

  setHost(host: boolean): void {
    this.isHost.set(host);
  }

  onError(data: ServerError): void {
    this.error.set(data);
  }

  clearError(): void {
    this.error.set(null);
  }

  onPlayerJoined(data: { playerId: string; name: string }): void {
    this.players.update(players => {
      const existing = players.findIndex(p => p.id === data.playerId);
      if (existing >= 0) {
        const updated = [...players];
        updated[existing] = {
          ...updated[existing],
          name: data.name,
          state: 'Connected' as ConnectionState
        };
        return updated;
      }
      return [...players, {
        id: data.playerId,
        name: data.name,
        isHost: false,
        score: 0,
        state: 'Connected' as ConnectionState,
        hasSubmitted: false,
        hasVoted: false
      }];
    });
  }

  onLobbyState(data: LobbyStatePayload): void {
    this.phase.set(data.phase);

    this.players.update(players => {
      const serverPlayers = data.players.map(p => ({
        id: p.playerId,
        name: p.name,
        isHost: p.isHost,
        score: p.score,
        state: p.state as ConnectionState,
        hasSubmitted: false,
        hasVoted: false
      }));

      // Identity resolution: capture server-assigned playerId
      if (!this.playerId()) {
        const pendingName = this.pendingName();
        const pendingIsHost = this.pendingIsHost();

        const selfPlayer = serverPlayers.find(p => p.name === pendingName);

        if (selfPlayer) {
          this.playerId.set(selfPlayer.id);
          this.playerName.set(selfPlayer.name);

          const code = this.roomCode();
          if (pendingIsHost) {
            sessionStorage.setItem(`host_${code}`, JSON.stringify({
              playerId: selfPlayer.id,
              name: pendingName
            }));
          } else {
            localStorage.setItem(`room_${code}_playerId`, selfPlayer.id);
          }

          this.clearPendingIdentity();
        }
      }

      return serverPlayers;
    });
  }

  onPlayerLeft(data: { playerId: string }): void {
    this.players.update(players =>
      players.filter(p => p.id !== data.playerId)
    );
  }

  onPlayerConnectionChanged(data: { playerId: string; state: ConnectionState }): void {
    this.players.update(players =>
      players.map(p =>
        p.id === data.playerId ? { ...p, state: data.state } : p
      )
    );
  }

  onPhaseChanged(data: { phase: RoomPhase }): void {
    this.phase.set(data.phase);
    if (data.phase === 'Lobby') {
      this.resetRoundState();
    }
  }

  onRoundStarted(data: RoundData): void {
    this.currentRound.set(data.round);
    this.currentPrompt.set(data.prompt);
    this.currentCategory.set(data.blank);
    this.roundSubPhase.set('Submitting');
    this.answers.set([]);
    this.players.update(players =>
      players.map(p => ({ ...p, hasSubmitted: false, hasVoted: false }))
    );
  }

  onVotingStarted(data: { answers: { id: string; text: string; authorId: string | null }[]; prompt: string; blank: string }): void {
    this.roundSubPhase.set('Voting');
    this.answers.set(data.answers.map(a => ({
      answerId: a.id,
      text: a.text,
      playerId: a.authorId ?? '',
      authorId: a.authorId
    })));
  }

  onRoundResults(data: {
    answers: AnswerEntry[];
    scores: Record<string, number>;
    roundNumber: number;
  }): void {
    this.roundSubPhase.set('Scoring');
    this.answers.set(data.answers);
    this.scores.set(data.scores);

    const entry: RoundHistoryEntry = {
      round: data.roundNumber,
      scores: data.scores,
      answers: data.answers
    };
    this.currentRoundData.set(entry);
    this.roundHistory.update(h => [...h, entry]);
  }

  onGameOver(data: { finalScores: FinalScore[]; totalRounds: number }): void {
    this.phase.set('GameOver');
    this.totalRounds.set(data.totalRounds);
    this.players.update(players =>
      players.map(p => {
        const fs = data.finalScores.find(s => s.playerId === p.id);
        return fs ? { ...p, score: fs.score } : p;
      })
    );
  }

  onTimerTick(data: { secondsRemaining: number; totalSeconds: number }): void {
    this.timerSecondsRemaining.set(data.secondsRemaining);
    this.timerTotalSeconds.set(data.totalSeconds);
  }

  resetRoundState(): void {
    this.currentPrompt.set(null);
    this.currentCategory.set(null);
    this.answers.set([]);
    this.scores.set({});
    this.roundSubPhase.set('Submitting');
    this.timerSecondsRemaining.set(0);
    this.timerTotalSeconds.set(0);
    this.currentRoundData.set(null);
  }

  submitAnswer(text: string): void {
    // Called by components — HubService handles the actual SignalR call
  }

  submitVote(answerId: string): void {
    // Called by components — HubService handles the actual SignalR call
  }

  leaveRoom(): void {
    this.roomCode.set(null);
    this.playerId.set('');
    this.playerName.set('');
    this.phase.set('Lobby');
    this.isHost.set(false);
    this.players.set([]);
    this.resetRoundState();
  }

  startGame(): void {
    // Called by components — HubService handles the actual SignalR call
  }
}
