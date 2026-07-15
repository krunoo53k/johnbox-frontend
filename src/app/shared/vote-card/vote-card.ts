import { Component, input, output } from '@angular/core';
import { AnswerEntry } from '../../models/hub-types';

@Component({
  selector: 'jc-vote-card',
  standalone: true,
  imports: [],
  template: `
    <div
      class="vote-card"
      [class.selected]="isSelected()"
      (click)="vote.emit(answer().answerId)"
    >
      <span class="vote-card-id">{{ answer().answerId }}</span>
      <span class="vote-card-text">{{ answer().text }}</span>
    </div>
  `,
  styles: [`
    .vote-card {
      padding: 1rem;
      border: 2px solid var(--surface-700);
      border-radius: 8px;
      background: var(--surface-800);
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s;
    }
    .vote-card:hover {
      border-color: var(--surface-500);
      background: var(--surface-750);
    }
    .vote-card.selected {
      border-color: var(--primary-color);
      background: var(--primary-color-200);
    }
    .vote-card-id {
      font-weight: 700;
      color: var(--primary-color);
      margin-right: 0.5rem;
    }
    .vote-card-text {
      color: var(--text-0);
    }
  `]
})
export class VoteCardComponent {
  answer = input.required<AnswerEntry>();
  isSelected = input(false);
  vote = output<string>();
}
