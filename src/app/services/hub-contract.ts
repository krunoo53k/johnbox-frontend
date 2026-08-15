import * as v from 'valibot';
import { RoomPhase, ConnectionState, type ServerError } from '../models/hub-types';

export type { ServerError };

// ─── Wire Schemas (mirror backend HubContractTests exact JSON keys) ───

export const PlayerJoinedWire = v.object({
  playerId: v.string(),
  name: v.string(),
});

export const PlayerLeftWire = v.object({
  playerId: v.string(),
});

export const RoomPhaseChangedWire = v.object({
  phase: v.string(),
});

export const LobbyStateWire = v.object({
  phase: v.string(),
  playerCount: v.number(),
  players: v.array(v.object({
    playerId: v.string(),
    name: v.string(),
    isHost: v.boolean(),
    score: v.number(),
    state: v.string(),
  })),
});

export const RoundStartedWire = v.object({
  round: v.number(),
  totalRounds: v.number(),
  prompt: v.string(),
  blank: v.optional(v.string(), '___'),
  authorId: v.optional(v.string()),
  authorName: v.optional(v.string()),
});

export const VotingStartedWire = v.object({
  answers: v.array(v.object({
    id: v.string(),
    text: v.string(),
  })),
  prompt: v.string(),
  blank: v.optional(v.string()),
});

export const YourAnswerIdWire = v.object({
  round: v.number(),
  answerId: v.string(),
});

export const RoundResultsWire = v.object({
  answers: v.array(v.object({
    id: v.string(),
    text: v.string(),
    isReal: v.boolean(),
    authorId: v.nullable(v.string()),
  })),
  scores: v.array(v.object({
    id: v.string(),
    displayName: v.string(),
    score: v.number(),
  })),
  round: v.number(),
  prompt: v.optional(v.string()),
});

export const GameOverWire = v.object({
  scores: v.array(v.object({
    id: v.string(),
    displayName: v.string(),
    score: v.number(),
  })),
});

export const ErrorWire = v.object({
  code: v.string(),
  message: v.string(),
});

export const RoomClosedWire = v.object({
  roomCode: v.string(),
  reason: v.string(),
});

export const PlayerSubmittedWire = v.object({
  playerId: v.string(),
});

export const PlayerVotedWire = v.object({
  playerId: v.string(),
});

// ─── Internal Domain Types (what game-state receives) ───

export interface PlayerJoined {
  playerId: string;
  name: string;
}

export interface PlayerLeft {
  playerId: string;
}

export interface PhaseChanged {
  phase: RoomPhase;
}

export interface LobbyState {
  phase: RoomPhase;
  players: import('../models/hub-types').Player[];
}

export interface RoundStarted {
  round: number;
  totalRounds: number;
  prompt: string;
  blank: string;
  authorId?: string;
  authorName?: string;
}

export interface VotingStarted {
  answers: import('../models/hub-types').AnswerEntry[];
  prompt: string;
  blank: string;
}

export interface RoundResults {
  answers: import('../models/hub-types').AnswerEntry[];
  scores: import('../models/hub-types').FinalScore[];
  round: number;
}

export interface GameOver {
  scores: import('../models/hub-types').FinalScore[];
}

export interface YourAnswerId {
  round: number;
  answerId: string;
}

export interface RoomClosed {
  roomCode: string;
  reason: string;
}

export interface PlayerSubmitted {
  playerId: string;
}

export interface PlayerVoted {
  playerId: string;
}

// ─── Mappers (wire -> internal, normalization lives here only) ───

export function mapPlayerJoined(wire: v.InferOutput<typeof PlayerJoinedWire>): PlayerJoined {
  return { playerId: wire.playerId, name: wire.name };
}

export function mapPlayerLeft(wire: v.InferOutput<typeof PlayerLeftWire>): PlayerLeft {
  return { playerId: wire.playerId };
}

export function mapRoomPhaseChanged(wire: v.InferOutput<typeof RoomPhaseChangedWire>): PhaseChanged {
  return { phase: wire.phase as RoomPhase };
}

export function mapLobbyState(wire: v.InferOutput<typeof LobbyStateWire>): LobbyState {
  return {
    phase: wire.phase as RoomPhase,
    players: wire.players.map(p => ({
      id: p.playerId,
      name: p.name,
      isHost: p.isHost,
      score: p.score,
      state: p.state as ConnectionState,
      hasSubmitted: false,
      hasVoted: false,
    })),
  };
}

export function mapRoundStarted(wire: v.InferOutput<typeof RoundStartedWire>): RoundStarted {
  return {
    round: wire.round,
    totalRounds: wire.totalRounds,
    prompt: wire.prompt,
    blank: wire.blank,
    authorId: wire.authorId,
    authorName: wire.authorName,
  };
}

export function mapVotingStarted(wire: v.InferOutput<typeof VotingStartedWire>): VotingStarted {
  return {
    prompt: wire.prompt,
    blank: wire.blank ?? '',
    answers: wire.answers.map(a => ({
      id: a.id,
      text: a.text,
      playerId: '',
      authorId: null,
    })),
  };
}

export function mapRoundResults(wire: v.InferOutput<typeof RoundResultsWire>): RoundResults {
  const answers: import('../models/hub-types').AnswerEntry[] = wire.answers.map(a => ({
    id: a.id,
    text: a.text,
    isReal: a.isReal,
    authorId: a.authorId,
    playerId: a.isReal ? '' : (a.authorId ?? ''),
  }));

  const scores: import('../models/hub-types').FinalScore[] = wire.scores.map(s => ({
    playerId: s.id,
    name: s.displayName,
    score: s.score,
  }));

  return { answers, scores, round: wire.round };
}

export function mapGameOver(wire: v.InferOutput<typeof GameOverWire>): GameOver {
  return {
    scores: wire.scores.map(s => ({
      playerId: s.id,
      name: s.displayName,
      score: s.score,
    })),
  };
}

export function mapYourAnswerId(wire: v.InferOutput<typeof YourAnswerIdWire>): YourAnswerId {
  return { round: wire.round, answerId: wire.answerId };
}

export function mapError(wire: v.InferOutput<typeof ErrorWire>): ServerError {
  return { code: wire.code, message: wire.message };
}

export function mapRoomClosed(wire: v.InferOutput<typeof RoomClosedWire>): RoomClosed {
  return { roomCode: wire.roomCode, reason: wire.reason };
}

export function mapPlayerSubmitted(wire: v.InferOutput<typeof PlayerSubmittedWire>): PlayerSubmitted {
  return { playerId: wire.playerId };
}

export function mapPlayerVoted(wire: v.InferOutput<typeof PlayerVotedWire>): PlayerVoted {
  return { playerId: wire.playerId };
}
