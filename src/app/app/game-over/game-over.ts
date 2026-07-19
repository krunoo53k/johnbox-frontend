import { Component, inject, OnInit, computed } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
  }

  playAgain(): void {
    const code = this.gameState.roomCode();
    if (!code) return;
    this.gameState.resetRoundState();
    this.hubService.startGame(code);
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
