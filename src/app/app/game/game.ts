import { Component, inject, OnInit, effect, runInInjectionContext, Injector, signal, computed } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HubService } from '../../services/hub';
import { GameStateService } from '../../services/game-state';
import { PlayerListComponent } from '../../shared/player-list/player-list';
import { AnswerInputComponent } from '../../shared/answer-input/answer-input';
import { VoteCardComponent } from '../../shared/vote-card/vote-card';
import { WaitingPanelComponent } from '../../shared/waiting-panel/waiting-panel';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'jc-game',
  standalone: true,
  imports: [PlayerListComponent, AnswerInputComponent, VoteCardComponent, WaitingPanelComponent],
  templateUrl: './game.html',
  styleUrls: ['./game.scss']
})
export class GameComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly hubService = inject(HubService);
  protected readonly gameState = inject(GameStateService);
  private readonly snackBar = inject(MatSnackBar);

  answerText = '';
  private playerNameMap = new Map<string, string>();
  private readonly _injector = inject(Injector);

  private voteInFlight = signal(false);
  private answerInFlight = signal(false);

  answerWaitPlayers = computed(() =>
    this.gameState.players().map(p => ({ name: p.name, done: p.hasSubmitted }))
  );

  voteWaitPlayers = computed(() =>
    this.gameState.players().map(p => ({ name: p.name, done: p.hasVoted }))
  );

  ngOnInit(): void {
    const code = this.route.snapshot.params['code'];
    this.gameState.setRoomCode(code);

    this.gameState.players().forEach(p => this.playerNameMap.set(p.id, p.name));

    let firstRun = true;
    runInInjectionContext(this._injector, () => {
      effect(() => {
        const error = this.gameState.error();
        if (firstRun) {
          firstRun = false;
          return;
        }
        if (error?.code === 'InvalidVote') {
          this.snackBar.open("You can't vote for your own answer!", undefined, { duration: 3000, panelClass: 'jc-error-snackbar' });
          this.gameState.clearError();
        }
      });
    });

    runInInjectionContext(this._injector, () => {
      effect(() => {
        const phase = this.gameState.phase();
        if (phase === 'RoundResults') {
          const code = this.gameState.roomCode();
          if (code) {
            this.router.navigate([this.gameState.isHost() ? '/host/score' : '/score', code]);
          }
        }
        if (phase === 'GameOver') {
          const code = this.gameState.roomCode();
          if (code) {
            this.router.navigate(['/game-over', code]);
          }
        }
      });
    });

    // Navigate to home when the room is closed by the server (e.g. janitor timeout)
    runInInjectionContext(this._injector, () => {
      effect(() => {
        const error = this.gameState.error();
        if (error?.code === 'ROOM_CLOSED') {
          this.snackBar.open(error.message, undefined, { duration: 3000 });
          this.router.navigate(['/']);
        }
      });
    });
  }

  getPlayerName(playerId: string): string {
    return this.playerNameMap.get(playerId) ?? 'Unknown';
  }

  submitAnswer(): void {
    if (this.gameState.playerHasSubmitted() || this.answerInFlight()) return;
    if (!this.answerText.trim()) return;
    const code = this.gameState.roomCode();
    if (!code) return;
    this.answerInFlight.set(true);
    this.gameState.markSelfSubmitted();
    this.hubService.submitInput(code, this.answerText.trim());
    this.answerText = '';
  }

  onVote(answerId: string): void {
    if (this.gameState.playerHasVoted() || this.voteInFlight()) return;
    const code = this.gameState.roomCode();
    if (!code) return;
    this.voteInFlight.set(true);
    this.gameState.markSelfVoted();
    this.hubService.submitVote(code, answerId);
  }

  leaveRoom(): void {
    const code = this.gameState.roomCode();
    if (code) {
      this.hubService.leaveRoom(code);
    }
    this.router.navigate(['/']);
  }
}
