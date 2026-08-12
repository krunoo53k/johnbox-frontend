import { Component, inject, OnInit, computed, effect, runInInjectionContext, Injector } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HubService } from '../../services/hub';
import { GameStateService } from '../../services/game-state';
import { ScoreDisplayComponent } from '../../shared/score-display/score-display';

@Component({
  selector: 'jc-game-over',
  standalone: true,
  imports: [ScoreDisplayComponent],
  templateUrl: './game-over.html',
  styleUrls: ['./game-over.scss']
})
export class GameOverComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly hubService = inject(HubService);
  protected readonly gameState = inject(GameStateService);
  private readonly injector = inject(Injector);
  private readonly snackBar = inject(MatSnackBar);

  finalScores = computed(() => {
    const players = this.gameState.players();
    return players.map(p => ({
      playerId: p.id,
      name: p.name,
      score: p.score
    })).sort((a, b) => b.score - a.score);
  });

  ngOnInit(): void {
    const code = this.route.snapshot.params['code'];
    this.gameState.setRoomCode(code);

    // Navigate to lobby when phase transitions to Lobby (after restart)
    // Navigate to game when phase transitions away from GameOver (e.g. after Play Again)
    runInInjectionContext(this.injector, () => {
      effect(() => {
        const phase = this.gameState.phase();
        if (phase === 'Lobby') {
          const roomCode = this.gameState.roomCode();
          if (roomCode) {
            this.router.navigate([this.gameState.isHost() ? '/host/lobby' : '/lobby', roomCode]);
          }
        }
        if (phase === 'InRound') {
          const roomCode = this.gameState.roomCode();
          if (roomCode) {
            this.router.navigate([this.gameState.isHost() ? '/host/game' : '/game', roomCode]);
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

  playAgain(): void {
    const code = this.gameState.roomCode();
    if (!code) return;
    this.hubService.restartGame(code);
  }

  leaveRoom(): void {
    const code = this.gameState.roomCode();
    if (code) {
      sessionStorage.removeItem(`host_${code}`);
      this.hubService.leaveRoom(code);
    }
    this.router.navigate(['/']);
  }
}
