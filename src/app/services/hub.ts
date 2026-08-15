import { Injectable, inject, OnDestroy } from '@angular/core';
import { HubConnection, HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';
import { HttpTransportType } from '@microsoft/signalr';
import * as v from 'valibot';
import { environment } from '../../environments/environment';
import { GameStateService } from './game-state';
import {
  PlayerJoinedWire, mapPlayerJoined,
  PlayerLeftWire, mapPlayerLeft,
  RoomPhaseChangedWire, mapRoomPhaseChanged,
  LobbyStateWire, mapLobbyState,
  RoundStartedWire, mapRoundStarted,
  VotingStartedWire, mapVotingStarted,
  RoundResultsWire, mapRoundResults,
  GameOverWire, mapGameOver,
  YourAnswerIdWire, mapYourAnswerId,
  ErrorWire, mapError,
  RoomClosedWire, mapRoomClosed,
  PlayerSubmittedWire, mapPlayerSubmitted,
  PlayerVotedWire, mapPlayerVoted,
  ServerError
} from './hub-contract';

@Injectable({ providedIn: 'root' })
export class HubService implements OnDestroy {
  private readonly hubUrl = environment.apiBaseUrl;
  private _connection: HubConnection | null = null;
  private readonly gameState = inject(GameStateService);

  get connection(): HubConnection {
    if (!this._connection) {
      this._connection = new HubConnectionBuilder()
        .withUrl(`${this.hubUrl}/hub/game`, {
          skipNegotiation: true,
          transport: HttpTransportType.WebSockets
        })
        .withStatefulReconnect()
        .withAutomaticReconnect({
          nextRetryDelayInMilliseconds: retryContext => {
            if (retryContext.previousRetryCount === 0) return 2000;
            return 4000;
          }
        })
        .build();

      this.setupEventHandlers();
    }
    return this._connection;
  }

  private setupEventHandlers(): void {
    const conn = this._connection!;

    conn.onclose(() => {
      this.gameState.setConnected(false);
    });

    conn.onreconnecting(() => {
      this.gameState.setConnected(false);
    });

    conn.onreconnected(() => {
      this.gameState.setConnected(true);
      const roomCode = this.gameState.roomCode();
      const playerId = this.gameState.playerId();
      const playerName = this.gameState.playerName();
      if (roomCode && playerId && playerName) {
        if (this.gameState.isHost()) {
          this.registerAsHost(roomCode, playerName);
        } else {
          this.joinRoom(roomCode, playerName, playerId);
        }
      }
    });

    conn.on('playerJoined', (raw: unknown) => {
      try {
        const wire = v.parse(PlayerJoinedWire, raw);
        this.gameState.onPlayerJoined(mapPlayerJoined(wire));
      } catch (e) {
        console.error('[hub] playerJoined contract violation:', e);
        this.gameState.onError({
          code: 'HUB_ERROR',
          message: 'Failed to process player joined event'
        });
      }
    });

    conn.on('lobbyState', (raw: unknown) => {
      try {
        const wire = v.parse(LobbyStateWire, raw);
        this.gameState.onLobbyState(mapLobbyState(wire));
      } catch (e) {
        console.error('[hub] lobbyState contract violation:', e);
        this.gameState.onError({
          code: 'HUB_ERROR',
          message: 'Failed to process lobby state event'
        });
      }
    });

    conn.on('playerLeft', (raw: unknown) => {
      try {
        const wire = v.parse(PlayerLeftWire, raw);
        this.gameState.onPlayerLeft(mapPlayerLeft(wire));
      } catch (e) {
        console.error('[hub] playerLeft contract violation:', e);
      }
    });

    conn.on('roomPhaseChanged', (raw: unknown) => {
      try {
        const wire = v.parse(RoomPhaseChangedWire, raw);
        this.gameState.onPhaseChanged(mapRoomPhaseChanged(wire));
      } catch (e) {
        console.error('[hub] roomPhaseChanged contract violation:', e);
      }
    });

    conn.on('roundStarted', (raw: unknown) => {
      try {
        const wire = v.parse(RoundStartedWire, raw);
        this.gameState.onRoundStarted(mapRoundStarted(wire));
      } catch (e) {
        console.error('[hub] roundStarted contract violation:', e);
      }
    });

    conn.on('votingStarted', (raw: unknown) => {
      try {
        const wire = v.parse(VotingStartedWire, raw);
        this.gameState.onVotingStarted(mapVotingStarted(wire));
      } catch (e) {
        console.error('[hub] votingStarted contract violation:', e);
      }
    });

    conn.on('roundResults', (raw: unknown) => {
      try {
        const wire = v.parse(RoundResultsWire, raw);
        this.gameState.onRoundResults(mapRoundResults(wire));
      } catch (e) {
        console.error('[hub] roundResults contract violation:', e);
      }
    });

    conn.on('yourAnswerId', (raw: unknown) => {
      try {
        const wire = v.parse(YourAnswerIdWire, raw);
        this.gameState.onYourAnswerId(mapYourAnswerId(wire));
      } catch (e) {
        console.error('[hub] yourAnswerId contract violation:', e);
      }
    });

    conn.on('gameOver', (raw: unknown) => {
      try {
        const wire = v.parse(GameOverWire, raw);
        this.gameState.onGameOver(mapGameOver(wire));
      } catch (e) {
        console.error('[hub] gameOver contract violation:', e);
      }
    });

    conn.on('error', (raw: unknown) => {
      try {
        const wire = v.parse(ErrorWire, raw);
        this.gameState.onError(mapError(wire));
      } catch (e) {
        console.error('[hub] error contract violation:', e);
      }
    });

    conn.on('RoomClosed', (raw: unknown) => {
      try {
        const wire = v.parse(RoomClosedWire, raw);
        this.gameState.onRoomClosed(mapRoomClosed(wire));
      } catch (e) {
        console.error('[hub] RoomClosed contract violation:', e);
      }
    });

    conn.on('playerSubmitted', (raw: unknown) => {
      try {
        const wire = v.parse(PlayerSubmittedWire, raw);
        this.gameState.onPlayerSubmitted(mapPlayerSubmitted(wire));
      } catch (e) {
        console.error('[hub] playerSubmitted contract violation:', e);
      }
    });

    conn.on('playerVoted', (raw: unknown) => {
      try {
        const wire = v.parse(PlayerVotedWire, raw);
        this.gameState.onPlayerVoted(mapPlayerVoted(wire));
      } catch (e) {
        console.error('[hub] playerVoted contract violation:', e);
      }
    });
  }

  async startConnection(): Promise<void> {
    if (this._connection?.state === HubConnectionState.Connected) return;
    try {
      await this.connection.start();
      this.gameState.setConnected(true);
    } catch (e) {
      console.error('Failed to start SignalR connection:', e);
      this.gameState.setConnected(false);
      this.gameState.onError({
        code: 'CONNECTION_ERROR',
        message: 'Could not connect to game server'
      } satisfies ServerError);
    }
  }

  async stopConnection(): Promise<void> {
    if (this._connection) {
      await this._connection.stop();
      this.gameState.setConnected(false);
    }
  }

  async registerAsHost(code: string, playerName: string): Promise<void> {
    await this.connection.invoke('registerAsHost', code, playerName);
  }

  async joinRoom(code: string, playerName: string, existingPlayerId?: string): Promise<void> {
    await this.connection.invoke('joinRoom', code, playerName, existingPlayerId ?? null);
  }

  async startGame(code: string): Promise<void> {
    await this.connection.invoke('startGame', code);
  }

  async startGameWithGameType(code: string, gameType: string): Promise<void> {
    await this.connection.invoke('StartGameWithGameType', code, gameType);
  }

  async submitInput(code: string, text: string): Promise<void> {
    await this.connection.invoke('submitInput', code, { text });
  }

  async submitVote(code: string, vote: string): Promise<void> {
    await this.connection.invoke('SubmitInput', code, { vote });
  }

  async advanceRound(code: string): Promise<void> {
    await this.connection.invoke('AdvanceRound', code);
  }

  async restartGame(code: string): Promise<void> {
    await this.connection.invoke('restartGame', code);
  }

  async leaveRoom(code: string): Promise<void> {
    try {
      await this.connection.invoke('leaveRoom', code);
    } catch {
      // Ignore errors on leave
    }
    this.gameState.leaveRoom();
    await this.stopConnection();
  }

  ngOnDestroy(): void {
    this.stopConnection().catch(() => {});
  }
}
