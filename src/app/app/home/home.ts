import { Component, inject, OnInit, signal } from '@angular/core';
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
  creating = signal(false);
  joining = signal(false);
  error = this.gameState.error;

  ngOnInit(): void {
    this.gameState.clearError();
    const savedName = sessionStorage.getItem('playerName');
    if (savedName) {
      this.playerName = savedName;
    }
  }

  requireName(): boolean {
    if (!this.playerName.trim()) {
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
    this.creating.set(true);
    this.gameState.clearError();
    try {
      const code = await this.roomService.createRoom();
      this.gameState.setRoomCode(code);
      this.gameState.setPendingIdentity(this.playerName.trim(), true);
      sessionStorage.setItem('playerName', this.playerName.trim());
      await this.hubService.startConnection();
      await this.hubService.registerAsHost(code, this.playerName.trim());
      this.gameState.setHost(true);
      sessionStorage.setItem(`host_${code}`, JSON.stringify({
        playerId: this.gameState.playerId() || 'pending',
        name: this.playerName.trim()
      }));
      this.router.navigate(['/host/lobby', code]);
    } catch (e) {
      console.error('Failed to create room:', e);
      this.snackBar.open('Failed to create room. Make sure the server is running.', 'Close', {
        duration: 5000,
        panelClass: ['error-snackbar']
      });
    } finally {
      this.creating.set(false);
    }
  }

  async joinRoom(): Promise<void> {
    if (!this.requireName()) return;
    if (this.roomCode.length !== 4) return;
    this.joining.set(true);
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
      this.gameState.setPlayerName(this.playerName.trim());
      sessionStorage.setItem('playerName', this.playerName.trim());
      this.router.navigate(['/lobby', this.roomCode]);
    } catch (e) {
      console.error('Failed to join room:', e);
      this.snackBar.open('Failed to join room. Make sure the server is running.', 'Close', {
        duration: 5000,
        panelClass: ['error-snackbar']
      });
    } finally {
      this.joining.set(false);
    }
  }
}
