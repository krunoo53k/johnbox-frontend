import { Component, input, output } from '@angular/core';
import { AnswerEntry } from '../../models/hub-types';

@Component({
  selector: 'jc-vote-card',
  standalone: true,
  imports: [],
  templateUrl: './vote-card.html',
  styleUrls: ['./vote-card.scss']
})
export class VoteCardComponent {
  answer = input.required<AnswerEntry>();
  isSelected = input(false);
  vote = output<string>();
}
