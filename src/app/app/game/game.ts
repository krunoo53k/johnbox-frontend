import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Button } from 'primeng/button';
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
  imports: [Button, PlayerListComponent, AnswerInputComponent, VoteCardComponent],
  template: `
    <div class="game-container">
      <div class="game-card">
        <!-- Timer -->
        @if (gameState.timerTotalSeconds() > 0) {
          <div class="timer-bar">
            <div
              class="timer-fill"
              [style.width.%]="(gameState.timerSecondsRemaining() / gameState.timerTotalSeconds()) * 100"
            ></div>
            <span class="timer-text">{{ gameState.timerSecondsRemaining() }}s</span>
          </div>
        }

        <!-- Phase header -->
        <div class="phase-header">
          @switch (gameState.roundSubPhase()) {
            @case ('Submitting') {
              <h2 class="prompt">{{ gameState.currentPrompt() }}</h2>
              <span class="category">{{ gameState.currentCategory() }}</span>
            }
            @case ('Voting') {
              <h2 class="phase-title">Vote on an answer</h2>
            }
            @case ('Scoring') {
              <h2 class="phase-title">Results</h2>
            }
          }
        </div>

        <!-- Submitter count (host only) -->
        @if (gameState.isHost() && gameState.roundSubPhase() === 'Submitting') {
          <div class="submitter-count">
            {{ gameState.submitterCount() }} / {{ gameState.connectedPlayers().length }} submitted
          </div>
        }

        <!-- Submitting phase -->
        @if (gameState.roundSubPhase() === 'Submitting' && !gameState.isHost()) {
          <jc-answer-input
            [disabled]="gameState.currentPlayer()?.hasSubmitted ?? false"
            [text]="answerText"
            (textChange)="answerText = $event"
            (submit)="submitAnswer()"
            class="answer-section"
          />
        }

        <!-- Voting phase -->
        @if (gameState.roundSubPhase() === 'Voting' && !gameState.isHost()) {
          <div class="vote-grid">
            @for (answer of gameState.answers(); track answer.answerId) {
              <jc-vote-card
                [answer]="answer"
                [isSelected]="selectedVote === answer.answerId"
                (vote)="selectVote($event)"
              />
            }
          </div>
          <p-button
            label="Submit Vote"
            (onClick)="submitVote()"
            [disabled]="!selectedVote"
            class="vote-submit-btn"
          />
        }

        <!-- Scoring / Results phase -->
        @if (gameState.roundSubPhase() === 'Scoring') {
          <div class="results-section">
            @for (answer of gameState.answers(); track answer.answerId) {
              <div class="result-row" [class.correct]="answer.playerId === '' || gameState.currentPlayer()?.id === answer.playerId">
                <span class="result-text">{{ answer.text }}</span>
                @if (answer.playerId !== '') {
                  <span class="result-author">
                    By: {{ getPlayerName(answer.playerId) }}
                  </span>
                } @else {
                  <span class="result-badge real">REAL</span>
                }
              </div>
            }
          </div>
        }

        <!-- Host view: player list with scores -->
        @if (gameState.isHost()) {
          <jc-player-list
            [players]="gameState.players()"
            [showScores]="gameState.phase() === 'GameOver'"
            class="host-player-list"
          />
        }

        <!-- Round number -->
        <div class="round-info">
          Round {{ gameState.currentRound() }} / {{ gameState.totalRounds() }}
        </div>
      </div>
    </div>
  `,
  styles: [`
    .game-container {
      display: flex;
      justify-content: center;
      align-items: flex-start;
      min-height: 100vh;
      background: var(--surface-900);
      padding: 1rem;
    }
    .game-card {
      max-width: 600px;
      width: 100%;
    }
    .timer-bar {
      position: relative;
      height: 8px;
      background: var(--surface-700);
      border-radius: 4px;
      overflow: hidden;
      margin-bottom: 1rem;
    }
    .timer-fill {
      height: 100%;
      background: var(--primary-color);
      transition: width 1s linear;
    }
    .timer-text {
      position: absolute;
      top: 100%;
      left: 50%;
      transform: translateX(-50%);
      font-size: 0.75rem;
      color: var(--text-500);
      margin-top: 0.25rem;
    }
    .phase-header {
      text-align: center;
      margin-bottom: 1.5rem;
    }
    .prompt {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--text-0);
      margin-bottom: 0.25rem;
    }
    .category {
      font-size: 0.85rem;
      color: var(--text-500);
      text-transform: uppercase;
    }
    .phase-title {
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--text-0);
    }
    .submitter-count {
      text-align: center;
      color: var(--text-500);
      font-size: 0.85rem;
      margin-bottom: 1rem;
    }
    .answer-section {
      margin-bottom: 1.5rem;
    }
    .vote-grid {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }
    .vote-submit-btn {
      width: 100%;
      margin-bottom: 1.5rem;
    }
    .results-section {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      margin-bottom: 1.5rem;
    }
    .result-row {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding: 0.75rem 1rem;
      background: var(--surface-800);
      border-radius: 8px;
      border: 1px solid var(--surface-700);
    }
    .result-row.correct {
      border-color: #4ade80;
    }
    .result-text {
      color: var(--text-0);
      font-weight: 500;
    }
    .result-author {
      font-size: 0.8rem;
      color: var(--text-500);
    }
    .result-badge {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .result-badge.real {
      background: var(--primary-color);
      color: var(--surface-900);
      align-self: flex-start;
    }
    .host-player-list {
      margin-top: 1rem;
    }
    .round-info {
      text-align: center;
      color: var(--text-500);
      font-size: 0.85rem;
      margin-top: 1rem;
    }
  `]
})
export class GameComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly hubService = inject(HubService);
  protected readonly gameState = inject(GameStateService);

  answerText = '';
  selectedVote = '';
  private playerNameMap = new Map<string, string>();

  protected readonly gameStateService = this.gameState;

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
