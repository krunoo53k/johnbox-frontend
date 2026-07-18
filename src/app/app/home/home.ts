import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { FormsModule } from '@angular/forms';
import { RoomService } from '../../services/room';
import { HubService } from '../../services/hub';
import { GameStateService } from '../../services/game-state';
import { RoomCodeInputComponent } from '../../shared/room-code-input/room-code-input';

@Component({
  selector: 'jc-home',
  standalone: true,
  imports: [RoomCodeInputComponent, FormsModule],
  templateUrl: './home.html',
  styleUrls: ['./home.scss']
})
export class HomeComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly roomService = inject(RoomService);
  private readonly hubService = inject(HubService);
  private readonly gameState = inject(GameStateService);
  private readonly snackBar = inject(MatSnackBar);

  roomCode = '';
  playerName = '';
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
      this.snackBar.open('Failed to create room. Make sure the server is running.', 'Close', {
        duration: 5000,
        panelClass: ['error-snackbar']
      });
    } finally {
      this.creating = false;
    }
  }

  async joinRoom(): Promise<void> {
    if (this.roomCode.length !== 4 || !this.playerName.trim()) return;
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
      this.gameState.setPlayerInfo('', this.playerName.trim());
      await this.hubService.startConnection();
      await this.hubService.joinRoom(this.roomCode, this.playerName.trim());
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
