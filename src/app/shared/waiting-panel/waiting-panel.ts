import { Component, input, computed } from '@angular/core';
import { MatProgressSpinner } from '@angular/material/progress-spinner';

export interface WaitingPlayer {
  name: string;
  done: boolean;
}

@Component({
  selector: 'jc-waiting-panel',
  imports: [MatProgressSpinner],
  templateUrl: './waiting-panel.html',
  styleUrls: ['./waiting-panel.scss']
})
export class WaitingPanelComponent {
  heading = input.required<string>();
  message = input<string>('Waiting for other players…');
  players = input.required<WaitingPlayer[]>();
  secondsLeft = input<number | null>(null);

  doneCount = computed(() => this.players().filter(p => p.done).length);
}
