export type RoomPhase = 'Lobby' | 'Starting' | 'InRound' | 'RoundResults' | 'GameOver';

export type RoundSubPhase = 'Submitting' | 'Voting' | 'Scoring';

export type ConnectionState = 'Connected' | 'Disconnected' | 'Left';

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  score: number;
  state: ConnectionState;
  hasSubmitted: boolean;
  hasVoted: boolean;
}

export interface RoundData {
  round: number;
  prompt: string;
  blank: string;
  totalRounds: number;
  timerTotalSeconds: number;
}

export interface VotingAnswer {
  id: string;
  text: string;
  authorId: string | null;
}

export interface AnswerEntry {
  id: string;
  text: string;
  playerId: string;
  authorId: string | null;
}

export interface ServerError {
  code: string;
  message: string;
}

export interface FinalScore {
  playerId: string;
  name: string;
  score: number;
}

export interface LobbyStatePayload {
  phase: RoomPhase;
  playerCount: number;
  players: { playerId: string; name: string; isHost: boolean; score: number; state: string }[];
}

export interface YourAnswerIdPayload {
  round: number;
  answerId: string;
}

export interface BackendScore {
  id: string;
  displayName: string;
  score: number;
}

export interface RoundResultsPayload {
  answers: AnswerEntry[];
  scores: BackendScore[];
  finalScores: FinalScore[];
  round: number;
}
