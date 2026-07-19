import { Component, input, computed } from '@angular/core';
import { FinalScore } from '../../models/hub-types';

export interface ScoreEntry extends FinalScore {
  rank: number;
}

export interface ScoreEntryWithDelta extends ScoreEntry {
  previousScore: number;
  roundPoints: number;
}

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
  playerNameMap = input<Map<string, string> | null>(null);
  showPreviousScore = input(false);
  roundPointsMap = input<Record<string, number> | null>(null);

  rankedScores = computed<ScoreEntry[]>(() => {
    const sorted = [...this.scores()].sort((a, b) => b.score - a.score);
    return sorted.map((s, i) => ({ ...s, rank: i + 1 }));
  });

  displayEntries = computed<ScoreEntry[] | ScoreEntryWithDelta[]>(() => {
    if (!this.showPreviousScore()) {
      return this.rankedScores();
    }
    return this.buildEntriesWithDeltas();
  });

  private buildEntriesWithDeltas(): ScoreEntryWithDelta[] {
    const finalScores = this.rankedScores();
    const pointsMap = this.roundPointsMap() ?? {};

    return finalScores.map(entry => ({
      ...entry,
      previousScore: entry.score - (pointsMap[entry.playerId] ?? 0),
      roundPoints: pointsMap[entry.playerId] ?? 0
    }));
  }
}
