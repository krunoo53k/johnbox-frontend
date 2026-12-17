import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'jc-answer-input',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './answer-input.html',
  styleUrls: ['./answer-input.scss']
})
export class AnswerInputComponent {
  disabled = input(false);
  text = input('');
  textChange = output<string>();
  submit = output();
}
