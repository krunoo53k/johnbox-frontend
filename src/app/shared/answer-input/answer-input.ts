import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'jc-answer-input',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="answer-input">
      <input
        type="text"
        [disabled]="disabled()"
        [ngModel]="text()"
        (ngModelChange)="textChange.emit($event)"
        (keyup.enter)="submit.emit()"
        placeholder="Type your answer..."
        class="answer-field"
      />
      <button
        pButton
        type="button"
        label="Submit"
        (click)="submit.emit()"
        [disabled]="disabled() || !text()"
        class="submit-btn"
      ></button>
    </div>
  `,
  styles: [`
    .answer-input {
      display: flex;
      gap: 0.5rem;
      width: 100%;
    }
    .answer-field {
      flex: 1;
      padding: 0.75rem 1rem;
      border: 2px solid var(--surface-700);
      border-radius: 8px;
      background: var(--surface-800);
      color: var(--text-0);
      font-size: 1rem;
    }
    .answer-field:focus {
      outline: none;
      border-color: var(--primary-color);
    }
    .answer-field:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .submit-btn {
      white-space: nowrap;
    }
  `]
})
export class AnswerInputComponent {
  disabled = input(false);
  text = input('');
  textChange = output<string>();
  submit = output();
}
