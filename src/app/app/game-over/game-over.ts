import { Component, inject, OnInit, computed } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Button } from 'primeng/button';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HubService } from '../../services/hub';
import { GameStateService } from '../../services/game-state';
import { ScoreDisplayComponent } from '../../shared/score-display/score-display';

@Component({
  selector: 'jc-game-over',
  standalone: true,
  imports: [Button, ScoreDisplayComponent],
  template: `
    <div class="game-over-container">
      <div class="game-over-card">
        <h1 class="title">Game Over!</h1>

        <div class="scores-section">
          <h2 class="section-title">Final Scores</h2>
          <jc-score-display
            [scores]="finalScores()"
            [showRank]="true"
          />
        </div>

        @if (gameState.isHost()) {
          <p-button
            label="Play Again"
            (onClick)="playAgain()"
            class="play-again-btn"
          />
        }

        <p-button
          label="Leave Room"
          (onClick)="leaveRoom()"
          variant="outlined"
          class="leave-btn"
        />
      </div>
    </div>
  `,
  styles: [`
    .game-over-container {
      display: flex;
      justify-content: center;
      align-items: flex-start;
      min-height: 100vh;
      background: var(--surface-900);
      padding: 1rem;
    }
    .game-over-card {
      text-align: center;
      max-width: 500px;
      width: 100%;
    }
    .title {
      font-size: 2rem;
      font-weight: 800;
      color: var(--text-0);
      margin-bottom: 1.5rem;
    }
    .section-title {
      color: var(--text-0);
      font-size: 1.25rem;
      font-weight: 600;
      margin-bottom: 1rem;
    }
    .scores-section {
      margin-bottom: 1.5rem;
    }
    .play-again-btn {
      width: 100%;
      margin-bottom: 0.75rem;
      padding: 0.75rem;
      font-size: 1.1rem;
    }
    .leave-btn {
      width: 100%;
    }
  `]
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
