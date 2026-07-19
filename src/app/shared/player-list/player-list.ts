import { Component, input, computed } from '@angular/core';
import { Player } from '../../models/hub-types';

@Component({
  selector: 'jc-player-list',
  standalone: true,
  imports: [],
  templateUrl: './player-list.html',
  styleUrls: ['./player-list.scss']
})
export class PlayerListComponent {
  players = input.required<Player[]>();
  showScores = input(false);

  sortedPlayers = computed(() =>
    [...this.players()].sort((a, b) => {
      if (a.isHost && !b.isHost) return -1;
      if (!a.isHost && b.isHost) return 1;
      return b.score - a.score;
    })
  );
}
