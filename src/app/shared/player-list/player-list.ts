import { Component, input, computed, Signal } from '@angular/core';
import { Player } from '../../models/hub-types';

@Component({
  selector: 'jc-player-list',
  standalone: true,
  imports: [],
  template: `
    <div class="player-list">
      @for (player of sortedPlayers(); track player.id) {
        <div class="player-row" [class.host]="player.isHost">
          <span class="player-name">{{ player.name }}</span>
          <span class="connection-dot" [class.connected]="player.state === 'Connected'" [class.disconnected]="player.state === 'Disconnected'" [class.left]="player.state === 'Left'"></span>
          @if (showScores()) {
            <span class="player-score">{{ player.score }}</span>
          }
          @if (player.isHost) {
            <span class="host-badge">HOST</span>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .player-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      width: 100%;
    }
    .player-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
      background: var(--surface-800);
      border-radius: 8px;
      border: 1px solid var(--surface-700);
    }
    .player-row.host {
      border-color: var(--primary-color);
    }
    .player-name {
      flex: 1;
      font-weight: 500;
      color: var(--text-0);
    }
    .connection-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--surface-600);
    }
    .connection-dot.connected {
      background: #4ade80;
    }
    .connection-dot.disconnected {
      background: #fbbf24;
    }
    .connection-dot.left {
      background: #f87171;
    }
    .player-score {
      font-weight: 700;
      color: var(--primary-color);
      min-width: 2ch;
      text-align: right;
    }
    .host-badge {
      font-size: 0.65rem;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
      background: var(--primary-color);
      color: var(--surface-900);
    }
  `]
})
export class PlayerListComponent {
  players = input.required<Signal<Player[]>>();
  showScores = input(false);

  private playersArray = computed(() => this.players()());

  sortedPlayers = computed(() =>
    [...this.playersArray()].sort((a, b) => {
      if (a.isHost && !b.isHost) return -1;
      if (!a.isHost && b.isHost) return 1;
      return b.score - a.score;
    })
  );
}
