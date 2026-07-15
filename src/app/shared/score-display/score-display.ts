import { Component, input, computed } from '@angular/core';
import { FinalScore } from '../../models/hub-types';

@Component({
  selector: 'jc-score-display',
  standalone: true,
  imports: [],
  template: `
    <div class="score-display">
      @for (entry of rankedScores(); track entry.playerId) {
        <div class="score-row" [class.leader]="entry.rank === 1">
          @if (showRank()) {
            <span class="rank">#{{ entry.rank }}</span>
          }
          <span class="player-name">{{ entry.name }}</span>
          <span class="player-score">{{ entry.score }}</span>
        </div>
      }
    </div>
  `,
  styles: [`
    .score-display {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      width: 100%;
    }
    .score-row {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.75rem 1rem;
      background: var(--surface-800);
      border-radius: 8px;
      border: 1px solid var(--surface-700);
    }
    .score-row.leader {
      border-color: var(--primary-color);
      background: var(--primary-color-900);
    }
    .rank {
      font-weight: 700;
      color: var(--text-500);
      min-width: 2ch;
    }
    .score-row.leader .rank {
      color: var(--primary-color);
    }
    .player-name {
      flex: 1;
      font-weight: 500;
      color: var(--text-0);
    }
    .player-score {
      font-weight: 700;
      font-size: 1.25rem;
      color: var(--primary-color);
    }
  `]
})
export class ScoreDisplayComponent {
  scores = input.required<FinalScore[]>();
  showRank = input(true);

  rankedScores = computed(() => {
    const sorted = [...this.scores()].sort((a, b) => b.score - a.score);
    return sorted.map((s, i) => ({ ...s, rank: i + 1 }));
  });
}
