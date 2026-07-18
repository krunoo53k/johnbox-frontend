import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HubService } from '../../services/hub';
import { GameStateService } from '../../services/game-state';
import { PlayerListComponent } from '../../shared/player-list/player-list';
import { AnswerInputComponent } from '../../shared/answer-input/answer-input';
import { VoteCardComponent } from '../../shared/vote-card/vote-card';
import { Player, AnswerEntry } from '../../models/hub-types';

@Component({
  selector: 'jc-game',
  standalone: true,
  imports: [PlayerListComponent, AnswerInputComponent, VoteCardComponent],
  templateUrl: './game.html',
  styleUrls: ['./game.scss']
})
export class GameComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly hubService = inject(HubService);
  protected readonly gameState = inject(GameStateService);

  answerText = '';
  selectedVote = '';
  private playerNameMap = new Map<string, string>();

  ngOnInit(): void {
    const code = this.route.snapshot.params['code'];
    this.gameState.setRoomCode(code);

    // Track player names for score reveal
    this.gameState.players().forEach(p => this.playerNameMap.set(p.id, p.name));

    // Listen for player joined events to update name map
    // (The gameState already handles this via onPlayerJoined)
  }

  getPlayerName(playerId: string): string {
    return this.playerNameMap.get(playerId) ?? 'Unknown';
  }

  submitAnswer(): void {
    if (!this.answerText.trim()) return;
    const code = this.gameState.roomCode();
    if (!code) return;
    this.hubService.submitInput(code, this.answerText.trim());
    this.answerText = '';
  }

  selectVote(answerId: string): void {
    this.selectedVote = answerId;
  }

  submitVote(): void {
    if (!this.selectedVote) return;
    const code = this.gameState.roomCode();
    if (!code) return;
    this.hubService.submitVote(code, this.selectedVote);
    this.selectedVote = '';
  }

  leaveRoom(): void {
    const code = this.gameState.roomCode();
    if (code) {
      this.hubService.leaveRoom(code);
    }
    this.router.navigate(['/']);
  }
}
