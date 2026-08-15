import { Component, inject, OnInit, effect, runInInjectionContext, Injector, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HubConnectionState } from '@microsoft/signalr';
import { MatSnackBar } from '@angular/material/snack-bar';
import { FormsModule } from '@angular/forms';
import { HubService } from '../../services/hub';
import { GameStateService } from '../../services/game-state';
import { PlayerListComponent } from '../../shared/player-list/player-list';

@Component({
  selector: 'jc-lobby',
  standalone: true,
  imports: [PlayerListComponent, FormsModule],
  templateUrl: './lobby.html',
  styleUrls: ['./lobby.scss']
})
export class LobbyComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly hubService = inject(HubService);
  protected readonly gameState = inject(GameStateService);
  private readonly injector = inject(Injector);
  private readonly snackBar = inject(MatSnackBar);

  selectedGameType = signal<string>('FakeOut');

  ngOnInit(): void {
    const code = this.route.snapshot.params['code'];
    this.gameState.setRoomCode(code);

    // Distinguish host from player using sessionStorage key
    const stored = sessionStorage.getItem(`host_${code}`);
    if (stored) {
      // --- Host path ---
      const hostData = JSON.parse(stored);
      this.gameState.setPlayerInfo(hostData.playerId, hostData.name);
      this.gameState.setPendingIdentity(hostData.name, true);
      this.gameState.setHost(true);

      if (this.hubService.connection.state !== HubConnectionState.Connected) {
        // Recovering from page refresh - need to re-register
        this.hubService.startConnection().then(() =>
          this.hubService.registerAsHost(code, hostData.name)
        );
      }
      // If already connected, host was registered on home page - playerJoined event will confirm
    } else {
      // --- Player path ---
      const playerName = this.gameState.playerName();

      this.gameState.setPendingIdentity(playerName, false);

      if (this.hubService.connection.state === HubConnectionState.Connected) {
        this.hubService.joinRoom(code, playerName);
      } else {
        this.hubService.startConnection().then(() =>
          this.hubService.joinRoom(code, playerName)
        );
      }
    }

    // Navigate to game when phase transitions to InRound
    runInInjectionContext(this.injector, () => {
      effect(() => {
        const phase = this.gameState.phase();
        if (phase === 'InRound') {
          const code = this.gameState.roomCode();
          if (code) {
            this.router.navigate([this.gameState.isHost() ? '/host/game' : '/game', code]);
          }
        }
      });
    });

    // Navigate to home when the room is closed by the server (e.g. janitor timeout)
    runInInjectionContext(this.injector, () => {
      effect(() => {
        const error = this.gameState.error();
        if (error?.code === 'ROOM_CLOSED') {
          this.snackBar.open(error.message, undefined, { duration: 3000 });
          this.router.navigate(['/']);
        }
      });
    });
  }

  async startGame(): Promise<void> {
    const code = this.gameState.roomCode();
    if (!code) return;
    try {
      await this.hubService.startGameWithGameType(code, this.selectedGameType());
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
}
