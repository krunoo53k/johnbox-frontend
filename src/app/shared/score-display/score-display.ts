import { Component, input, computed } from '@angular/core';
import { FinalScore } from '../../models/hub-types';

@Component({
  selector: 'jc-score-display',
  standalone: true,
  imports: [],
  templateUrl: './score-display.html',
  styleUrls: ['./score-display.scss']
})
export class ScoreDisplayComponent {
  scores = input.required<FinalScore[]>();
  showRank = input(true);

  rankedScores = computed(() => {
    const sorted = [...this.scores()].sort((a, b) => b.score - a.score);
    return sorted.map((s, i) => ({ ...s, rank: i + 1 }));
  });
}
