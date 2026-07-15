import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Button } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { RoomService } from '../../services/room';
import { HubService } from '../../services/hub';
import { GameStateService } from '../../services/game-state';
import { RoomCodeInputComponent } from '../../shared/room-code-input/room-code-input';

@Component({
  selector: 'jc-home',
  standalone: true,
  imports: [Button, MessageModule, RoomCodeInputComponent],
  providers: [MessageService],
  template: `
    <div class="home-container">
      <div class="home-card">
        <h1 class="title">JohnCube</h1>
        <p class="subtitle">Jackbox-style party game</p>

        <div class="actions">
          <p-button
            label="Create Room"
            (onClick)="createRoom()"
            [disabled]="creating"
            class="action-btn create"
          />

          <div class="join-section">
            <jc-room-code-input [(code)]="roomCode" [disabled]="joining" />
            <p-button
              label="Join"
              (onClick)="joinRoom()"
              [disabled]="joining || roomCode.length !== 4"
              class="action-btn join"
            />
          </div>
        </div>

        @if (error()) {
          <p-message severity="error" class="error-msg">
            {{ error() }}
          </p-message>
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
      background: var(--surface-900);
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
      color: var(--text-0);
      margin-bottom: 0.25rem;
    }
    .subtitle {
      color: var(--text-500);
      margin-bottom: 2rem;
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
      background: var(--primary-color);
      border-color: var(--primary-color);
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
    }
  `]
})
export class HomeComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly roomService = inject(RoomService);
  private readonly hubService = inject(HubService);
  private readonly gameState = inject(GameStateService);
  private readonly messageService = inject(MessageService);

  roomCode = '';
  creating = false;
  joining = false;
  error = this.gameState.error;

  ngOnInit(): void {
    this.gameState.clearError();
  }

  async createRoom(): Promise<void> {
    this.creating = true;
    this.gameState.clearError();
    try {
      const code = await this.roomService.createRoom();
      sessionStorage.setItem(`host_${code}`, JSON.stringify({ code }));
      this.gameState.setRoomCode(code);
      await this.hubService.startConnection();
      await this.hubService.registerAsHost(code);
      this.router.navigate(['/host/lobby', code]);
    } catch (e) {
      console.error('Failed to create room:', e);
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Failed to create room. Make sure the server is running.'
      });
    } finally {
      this.creating = false;
    }
  }

  async joinRoom(): Promise<void> {
    if (this.roomCode.length !== 4) return;
    this.joining = true;
    this.gameState.clearError();
    try {
      const exists = await this.roomService.roomExists(this.roomCode);
      if (!exists.exists) {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Room not found'
        });
        return;
      }
      if (exists.phase !== 'Lobby') {
        this.messageService.add({
          severity: 'warn',
          summary: 'Game in progress',
          detail: 'This game has already started'
        });
        return;
      }
      const playerName = prompt('Enter your name:');
      if (!playerName) return;
      this.gameState.setRoomCode(this.roomCode);
      this.gameState.setPlayerInfo('', playerName);
      await this.hubService.startConnection();
      await this.hubService.joinRoom(this.roomCode, playerName);
      this.router.navigate(['/lobby', this.roomCode]);
    } catch (e) {
      console.error('Failed to join room:', e);
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Failed to join room. Make sure the server is running.'
      });
    } finally {
      this.joining = false;
    }
  }
}
