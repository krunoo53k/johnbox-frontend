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
  templateUrl: './lobby.html',
  styleUrls: ['./lobby.scss']
})
export class LobbyComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly hubService = inject(HubService);
  protected readonly gameState = inject(GameStateService);

  ngOnInit(): void {
    const code = this.route.snapshot.params['code'];
    this.gameState.setRoomCode(code);

    // Check for host recovery on refresh
    const stored = sessionStorage.getItem(`host_${code}`);
    if (stored && this.gameState.playerId() === '') {
      const { playerId } = JSON.parse(stored);
      this.gameState.setPlayerInfo(playerId, '');
      this.gameState.setHost(true);
      if (this.hubService.connection.state === HubConnectionState.Connected) {
        this.hubService.registerAsHost(code, playerId);
      } else {
        this.hubService.startConnection().then(() =>
          this.hubService.registerAsHost(code, playerId)
        );
      }
    } else if (this.gameState.playerId() === '') {
      // Player joining - name was set on home page before navigation
      const playerName = this.gameState.playerName();
      if (!playerName) {
        this.router.navigate(['/']);
        return;
      }
      if (this.hubService.connection.state === HubConnectionState.Connected) {
        this.hubService.joinRoom(code, playerName, this.gameState.playerId());
      } else {
        this.hubService.startConnection().then(() =>
          this.hubService.joinRoom(code, playerName, this.gameState.playerId())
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
