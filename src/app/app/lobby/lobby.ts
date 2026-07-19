import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HubConnectionState } from '@microsoft/signalr';
import { HubService } from '../../services/hub';
import { GameStateService } from '../../services/game-state';
import { PlayerListComponent } from '../../shared/player-list/player-list';

@Component({
  selector: 'jc-lobby',
  standalone: true,
  imports: [PlayerListComponent],
  template: `
    <div class="lobby-container">
      <div class="lobby-card">
        <div class="room-code-display">
          <span class="label">Room Code</span>
          <span class="code">{{ gameState.roomCode() }}</span>
        </div>

        <div class="player-section">
          <h2 class="section-title">
            @if (gameState.isHost()) {
              Players
            } @else {
              Waiting for host...
            }
          </h2>
          <jc-player-list
            [players]="gameState.players()"
            [showScores]="false"
          />
        </div>

        @if (gameState.isHost()) {
          <button
            mat-flat-button
            class="start-btn"
            (click)="startGame()"
            [disabled]="!gameState.canStartGame()"
          >
            Start Game
          </button>
        }

        <button
          mat-stroked-button
          class="leave-btn"
          (click)="leaveRoom()"
        >
          Leave Room
        </button>
      </div>
    </div>
  `,
  styles: [`
    .lobby-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background: #121212;
      padding: 1rem;
    }
    .lobby-card {
      text-align: center;
      max-width: 500px;
      width: 100%;
    }
    .room-code-display {
      margin-bottom: 1.5rem;
    }
    .room-code-display .label {
      display: block;
      font-size: 0.85rem;
      color: rgba(255, 255, 255, 0.6);
      margin-bottom: 0.25rem;
    }
    .room-code-display .code {
      font-size: 2rem;
      font-weight: 800;
      letter-spacing: 0.3em;
      color: #bb86fc;
    }
    .section-title {
      color: #fff;
      font-size: 1.25rem;
      font-weight: 600;
      margin-bottom: 1rem;
    }
    .start-btn {
      width: 100%;
      margin-top: 1.5rem;
      padding: 0.75rem;
      font-size: 1.1rem;
    }
    .leave-btn {
      width: 100%;
      margin-top: 0.75rem;
    }
  `]
})
export class LobbyComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly hubService = inject(HubService);
  protected readonly gameState = inject(GameStateService);

  ngOnInit(): void {
    const code = this.route.snapshot.params['code'];
    this.gameState.setRoomCode(code);

    // Distinguish host from player using sessionStorage key
    const stored = sessionStorage.getItem(`host_${code}`);
    if (stored) {
      // --- Host path ---
      const hostData = JSON.parse(stored);
      this.gameState.setPlayerInfo(hostData.playerId, 'Host');
      this.gameState.setPendingIdentity('Host', true);
      this.gameState.setHost(true);

      if (this.hubService.connection.state !== HubConnectionState.Connected) {
        // Recovering from page refresh - need to re-register
        this.hubService.startConnection().then(() =>
          this.hubService.registerAsHost(code)
        );
      }
      // If already connected, host was registered on home page - playerJoined event will confirm
    } else {
      // --- Player path ---
      const playerName = this.gameState.playerName();
      const cachedPlayerId = localStorage.getItem(`room_${code}_playerId`) || undefined;

      this.gameState.setPendingIdentity(playerName, false);
      if (cachedPlayerId) {
        this.gameState.setPlayerInfo(cachedPlayerId, playerName);
      }

      if (this.hubService.connection.state === HubConnectionState.Connected) {
        this.hubService.joinRoom(code, playerName, cachedPlayerId);
      } else {
        this.hubService.startConnection().then(() =>
          this.hubService.joinRoom(code, playerName, cachedPlayerId)
        );
      }
    }
  }

  async startGame(): Promise<void> {
    const code = this.gameState.roomCode();
    if (!code) return;
    try {
      await this.hubService.startGame(code);
    } catch (e) {
      console.error('Failed to start game:', e);
    }
  }

  async leaveRoom(): Promise<void> {
    const code = this.gameState.roomCode();
    if (code) {
      sessionStorage.removeItem(`host_${code}`);
      await this.hubService.leaveRoom(code);
    }
    this.router.navigate(['/']);
  }

  ngOnDestroy(): void {
    // Nothing to clean up - HubService handles it
  }
}
