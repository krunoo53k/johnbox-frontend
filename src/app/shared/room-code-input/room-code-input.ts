import { Component, input, output, computed, model } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'jc-room-code-input',
  standalone: true,
  imports: [FormsModule],
  template: `
    <input
      type="text"
      [disabled]="disabled()"
      [ngModel]="code()"
      (ngModelChange)="codeChange.emit($event)"
      maxlength="4"
      class="room-code-input"
      placeholder="ABC1"
      pattern="[A-Z2-9]*"
      (input)="onInput($event)"
    />
  `,
  styles: [`
    .room-code-input {
      text-transform: uppercase;
      letter-spacing: 0.5em;
      font-size: 1.5rem;
      text-align: center;
      width: 100%;
      max-width: 200px;
      padding: 0.5rem;
      border: 2px solid var(--surface-700);
      border-radius: 8px;
      background: var(--surface-800);
      color: var(--text-0);
    }
    .room-code-input:focus {
      outline: none;
      border-color: var(--primary-color);
    }
    .room-code-input:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `]
})
export class RoomCodeInputComponent {
  code = input<string>('');
  disabled = input(false);
  codeChange = output<string>();

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = input.value.toUpperCase().replace(/[^A-Z2-9]/g, '');
  }
}
