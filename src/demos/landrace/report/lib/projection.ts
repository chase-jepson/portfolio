import type { ImprovementEntry } from './report';

const MAX_SCORE = 100;

export interface ScoreProjection {
  totalLift: number;
  currentScore: number;
  projectedScore: number;
  currentScoreRounded: number;
  projectedScoreRounded: number;
}

export function computeProjection(
  overallScore: number,
  improvements: ReadonlyArray<ImprovementEntry>,
): ScoreProjection {
  const rawLift = improvements.reduce(
    (acc, imp) => acc + (imp.estimated_impact ?? 0),
    0,
  );
  const totalLift = Math.round(rawLift * 10) / 10;
  const currentScoreRounded = Math.round(overallScore);
  const projectedScore = Math.min(MAX_SCORE, overallScore + totalLift);
  const projectedScoreRounded = Math.round(projectedScore);
  return {
    totalLift,
    currentScore: overallScore,
    projectedScore,
    currentScoreRounded,
    projectedScoreRounded,
  };
}

export function projectedRank(
  homeScore: number,
  competitorScores: readonly number[],
  netGain: number,
): number {
  const mine = Math.round(Math.min(MAX_SCORE, homeScore + netGain));
  return 1 + competitorScores.filter((score) => Math.round(score) > mine).length;
}
