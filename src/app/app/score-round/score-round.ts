import { Component, inject, OnInit, computed, effect, signal, runInInjectionContext, Injector } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HubService } from '../../services/hub';
import { GameStateService } from '../../services/game-state';
import { ScoreDisplayComponent } from '../../shared/score-display/score-display';
import { FinalScore } from '../../models/hub-types';

@Component({
  selector: 'jc-score-round',
  standalone: true,
  imports: [ScoreDisplayComponent],
  templateUrl: './score-round.html',
  styleUrls: ['./score-round.scss']
})
export class ScoreRoundComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly hubService = inject(HubService);
  protected readonly gameState = inject(GameStateService);
  private readonly injector = inject(Injector);

  private readonly SCORING_DISPLAY_SECONDS = 5;
  private readonly TICK_MS = 1000;
  // Must equal the .timer-fill CSS transition duration, so the final
  // 20% -> 0% slide finishes before we advance.
  private readonly ADVANCE_DELAY_MS = 1000;

  timerSeconds = signal(this.SCORING_DISPLAY_SECONDS);
  private timerInterval: ReturnType<typeof setInterval> | null = null;
  private advanceTimeout: ReturnType<typeof setTimeout> | null = null;
  isAdvancing = false;

  roundNumber = computed(() => this.gameState.currentRoundData()?.round ?? this.gameState.currentRound());

  finalScores = computed<FinalScore[]>(() => {
    const players = this.gameState.players();
    return players.map(p => ({
      playerId: p.id,
      name: p.name,
      score: p.score
    })).sort((a, b) => b.score - a.score);
  });

  roundPoints = computed<Record<string, number> | null>(() => {
    const history = this.gameState.roundHistory();
    const current = this.gameState.currentRoundData();
    if (!current) return null;

    const points: Record<string, number> = {};
    const prevRound = history.find(h => h.round === current.round - 1);

    for (const score of current.scores) {
      const prevScore = prevRound?.scores.find(s => s.playerId === score.playerId)?.score ?? 0;
      points[score.playerId] = score.score - prevScore;
    }

    return points;
  });

  answers = computed(() => {
    return this.gameState.currentRoundData()?.answers ?? [];
  });

  playerNameMap = computed(() => this.gameState.currentPlayerNameMap());

  timerProgress = computed(() => {
    return (this.timerSeconds() / this.SCORING_DISPLAY_SECONDS) * 100;
  });

  ngOnInit(): void {
    const code = this.route.snapshot.params['code'];
    this.gameState.setRoomCode(code);

    this.startTimer();

    runInInjectionContext(this.injector, () => {
      effect(() => {
        const phase = this.gameState.phase();
        if (phase === 'InRound') {
          this.stopTimer();
          const roomCode = this.gameState.roomCode();
          if (roomCode) {
            this.router.navigate([this.gameState.isHost() ? '/host/game' : '/game', roomCode]);
          }
        }
        if (phase === 'GameOver') {
          this.stopTimer();
          const roomCode = this.gameState.roomCode();
          if (roomCode) {
            this.router.navigate(['/game-over', roomCode]);
          }
        }
      });
    });
  }

  startTimer(): void {
    this.timerSeconds.set(this.SCORING_DISPLAY_SECONDS);
    this.isAdvancing = false;
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      const current = this.timerSeconds();
      if (current <= 1) {
        this.timerSeconds.set(0);
        this.stopTimer();
        if (this.gameState.isHost()) {
          // Let the final width transition finish before advancing.
          this.advanceTimeout = setTimeout(() => {
            this.advanceTimeout = null;
            this.advanceRound();
          }, this.ADVANCE_DELAY_MS);
        }
        // Non-host: bar rests at 0; the phase effect navigates us
        // away once the host's advance changes the phase.
      } else {
        this.timerSeconds.set(current - 1);
      }
    }, this.TICK_MS);
  }

  stopTimer(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    if (this.advanceTimeout) {
      clearTimeout(this.advanceTimeout);
      this.advanceTimeout = null;
    }
  }

  nextRound(): void {
    if (this.gameState.isHost() && !this.isAdvancing) {
      this.stopTimer();
      this.advanceRound();
    }
  }

  private advanceRound(): void {
    if (this.isAdvancing) return;
    this.isAdvancing = true;
    const code = this.gameState.roomCode();
    if (code) {
      this.hubService.advanceRound(code).catch((e: unknown) => {
        console.error('Failed to advance round:', e);
        this.isAdvancing = false;
        this.startTimer();
      });
    }
  }

  leaveRoom(): void {
    const code = this.gameState.roomCode();
    if (code) {
      this.hubService.leaveRoom(code);
    }
    this.router.navigate(['/']);
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }
}
