import { Component, input, output, computed, model } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'jc-room-code-input',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './room-code-input.html',
  styleUrls: ['./room-code-input.scss']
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
