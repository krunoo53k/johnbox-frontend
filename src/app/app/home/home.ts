import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatInputModule } from '@angular/material/input';
import { RoomService } from '../../services/room';
import { HubService } from '../../services/hub';
import { GameStateService } from '../../services/game-state';
import { RoomCodeInputComponent } from '../../shared/room-code-input/room-code-input';

@Component({
  selector: 'jc-home',
  standalone: true,
  imports: [RoomCodeInputComponent, MatInputModule, FormsModule],
  template: `
    <div class="home-container">
      <div class="home-card">
        <h1 class="title">JohnCube</h1>
        <p class="subtitle">Jackbox-style party game</p>

        <div class="name-section">
          <input
            matInput
            type="text"
            class="name-input"
            placeholder="Enter your username"
            [(ngModel)]="username"
            (keydown.enter)="createRoom()"
            maxlength="20"
          />
        </div>

        <div class="actions">
          <button
            mat-flat-button
            class="action-btn create"
            (click)="createRoom()"
            [disabled]="creating"
          >
            Create Room
          </button>

          <div class="join-section">
            <jc-room-code-input [(code)]="roomCode" [disabled]="joining" />
            <button
              mat-flat-button
              class="action-btn join"
              (click)="joinRoom()"
              [disabled]="joining || roomCode.length !== 4"
            >
              Join
            </button>
          </div>
        </div>

        @if (error()) {
          <div class="error-msg">{{ error() }}</div>
        }
      </div>
    </div>
  `,
  styles: [`
    .home-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background: #121212;
      padding: 1rem;
    }
    .home-card {
      text-align: center;
      max-width: 400px;
      width: 100%;
    }
    .title {
      font-size: 2.5rem;
      font-weight: 800;
      color: #fff;
      margin-bottom: 0.25rem;
    }
    .subtitle {
      color: rgba(255, 255, 255, 0.6);
      margin-bottom: 1.5rem;
    }
    .name-section {
      margin-bottom: 1.5rem;
    }
    .name-input {
      width: 100%;
      text-align: center;
      font-size: 1rem;
      padding: 0.75rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 4px;
      color: #fff;
      outline: none;
    }
    .name-input:focus {
      border-color: #bb86fc;
    }
    .name-input::placeholder {
      color: rgba(255, 255, 255, 0.4);
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }
    .action-btn {
      width: 100%;
      font-size: 1.1rem;
      padding: 0.75rem 1.5rem;
    }
    .action-btn.create {
      background: #bb86fc;
      color: #000;
    }
    .join-section {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
    }
    .error-msg {
      margin-top: 1rem;
      width: 100%;
      color: #cf6679;
      font-size: 0.875rem;
    }
  `]
})
export class HomeComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly roomService = inject(RoomService);
  private readonly hubService = inject(HubService);
  private readonly gameState = inject(GameStateService);
  private readonly snackBar = inject(MatSnackBar);

  roomCode = '';
  username = '';
  creating = false;
  joining = false;
  error = this.gameState.error;

  ngOnInit(): void {
    this.gameState.clearError();
    const savedName = sessionStorage.getItem('playerName');
    if (savedName) {
      this.username = savedName;
    }
  }

  requireName(): boolean {
    if (!this.username.trim()) {
      this.snackBar.open('Hey, you need a name!!!', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
      return false;
    }
    return true;
  }

  async createRoom(): Promise<void> {
    if (!this.requireName()) return;
    this.creating = true;
    this.gameState.clearError();
    try {
      const code = await this.roomService.createRoom();
      this.gameState.setRoomCode(code);
      this.gameState.setPendingIdentity(this.username.trim(), true);
      sessionStorage.setItem('playerName', this.username.trim());
      await this.hubService.startConnection();
      await this.hubService.registerAsHost(code);
      this.gameState.setHost(true);
      this.router.navigate(['/host/lobby', code]);
    } catch (e) {
      console.error('Failed to create room:', e);
      this.snackBar.open('Failed to create room. Make sure the server is running.', 'Close', {
        duration: 5000,
        panelClass: ['error-snackbar']
      });
    } finally {
      this.creating = false;
    }
  }

  async joinRoom(): Promise<void> {
    if (!this.requireName()) return;
    if (this.roomCode.length !== 4) return;
    this.joining = true;
    this.gameState.clearError();
    try {
      const exists = await this.roomService.roomExists(this.roomCode);
      if (!exists.exists) {
        this.snackBar.open('Room not found', 'Close', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
        return;
      }
      if (exists.phase !== 'Lobby') {
        this.snackBar.open('This game has already started', 'Close', {
          duration: 3000,
          panelClass: ['warn-snackbar']
        });
        return;
      }
      this.gameState.setRoomCode(this.roomCode);
      this.gameState.setPlayerName(this.username.trim());
      sessionStorage.setItem('playerName', this.username.trim());
      this.router.navigate(['/lobby', this.roomCode]);
    } catch (e) {
      console.error('Failed to join room:', e);
      this.snackBar.open('Failed to join room. Make sure the server is running.', 'Close', {
        duration: 5000,
        panelClass: ['error-snackbar']
      });
    } finally {
      this.joining = false;
    }
  }
}
