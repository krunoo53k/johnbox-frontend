import { Injectable, inject, OnDestroy } from '@angular/core';
import { HubConnection, HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';
import { HttpTransportType } from '@microsoft/signalr';
import { environment } from '../../environments/environment';
import { GameStateService } from './game-state';
import {
  RoomPhase,
  ConnectionState,
  RoundData,
  ServerError,
  BackendScore,
  AnswerEntry,
  LobbyStatePayload,
  YourAnswerIdPayload,
  RoundResultsPayload,
  VotingAnswer
} from '../models/hub-types';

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

    conn.on('playerJoined', (data: { playerId: string; name: string }) => {
      try {
        this.gameState.onPlayerJoined(data);
      } catch (e) {
        console.error('Error handling playerJoined:', e);
        this.gameState.onError({
          code: 'HUB_ERROR',
          message: 'Failed to process player joined event'
        });
      }
    });

    conn.on('lobbyState', (data: LobbyStatePayload) => {
      try {
        this.gameState.onLobbyState(data);
      } catch (e) {
        console.error('Error handling lobbyState:', e);
        this.gameState.onError({
          code: 'HUB_ERROR',
          message: 'Failed to process lobby state event'
        });
      }
    });

    conn.on('playerLeft', (data: { playerId: string }) => {
      try {
        this.gameState.onPlayerLeft(data);
      } catch (e) {
        console.error('Error handling playerLeft:', e);
      }
    });

    conn.on('playerConnectionChanged', (data: { playerId: string; state: ConnectionState }) => {
      try {
        this.gameState.onPlayerConnectionChanged(data);
      } catch (e) {
        console.error('Error handling playerConnectionChanged:', e);
      }
    });

    conn.on('roomPhaseChanged', (data: { phase: RoomPhase }) => {
      try {
        this.gameState.onPhaseChanged(data);
      } catch (e) {
        console.error('Error handling roomPhaseChanged:', e);
      }
    });

    conn.on('roundStarted', (data: RoundData) => {
      try {
        this.gameState.onRoundStarted(data);
      } catch (e) {
        console.error('Error handling roundStarted:', e);
      }
    });

    conn.on('votingStarted', (data: { answers: VotingAnswer[]; prompt: string; blank: string }) => {
      try {
        this.gameState.onVotingStarted(data);
      } catch (e) {
        console.error('Error handling votingStarted:', e);
      }
    });

    conn.on('roundResults', (data: RoundResultsPayload) => {
      try {
        this.gameState.onRoundResults(data);
      } catch (e) {
        console.error('Error handling roundResults:', e);
      }
    });

    conn.on('yourAnswerId', (data: YourAnswerIdPayload) => {
      try {
        this.gameState.onYourAnswerId(data);
      } catch (e) {
        console.error('Error handling yourAnswerId:', e);
      }
    });

    conn.on('gameOver', (data: { finalScores: BackendScore[]; totalRounds: number }) => {
      try {
        this.gameState.onGameOver(data);
      } catch (e) {
        console.error('Error handling gameOver:', e);
      }
    });

    conn.on('timerTick', (data: { secondsRemaining: number; totalSeconds: number }) => {
      try {
        this.gameState.onTimerTick(data);
      } catch (e) {
        console.error('Error handling timerTick:', e);
      }
    });

    conn.on('error', (data: ServerError) => {
      this.gameState.onError(data);
    });
  }

  async startConnection(): Promise<void> {
    if (this._connection?.state === HubConnectionState.Connected) return; // Already connected
    try {
      await this.connection.start();
      this.gameState.setConnected(true);
    } catch (e) {
      console.error('Failed to start SignalR connection:', e);
      this.gameState.setConnected(false);
      this.gameState.onError({
        code: 'CONNECTION_ERROR',
        message: 'Could not connect to game server'
      });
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
