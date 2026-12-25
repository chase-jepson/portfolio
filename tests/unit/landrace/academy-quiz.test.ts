import { describe, expect, test } from 'vitest';
import { courses } from '../../../src/demos/landrace/academy/content';
import {
  QUIZ_START, bandFor, countCorrect, isFinished, quizReducer, type Answer, type QuizEvent, type QuizState,
} from '../../../src/demos/landrace/academy/quiz';

const quiz = courses[0]!.lesson.quiz;
const RIGHT = quiz.map(({ correctIndex }) => correctIndex);

const run = (events: readonly QuizEvent[], from: QuizState = QUIZ_START) =>
  events.reduce((state, event) => quizReducer(state, event, quiz), from);
const pick = (option: Answer): QuizEvent => ({ type: 'pick', option });
const submit: QuizEvent = { type: 'submit' };
const next: QuizEvent = { type: 'next' };
const restart: QuizEvent = { type: 'restart' };
const answerAll = (answers: readonly Answer[]) => run(answers.flatMap((answer) => [pick(answer), submit, next]));

describe('one question', () => {
  test('a pick can change until it is submitted', () => {
    expect(run([pick(2)]).picked).toBe(2);
    expect(run([pick(2), pick(0)])).toEqual({ ...QUIZ_START, picked: 0 });
  });

  test('submit keeps the answer and stays on the question', () => {
    expect(run([pick(2), submit])).toEqual({ index: 0, picked: 2, isSubmitted: true, answers: [2] });
  });

  test('nothing is submitted without a pick', () => {
    expect(run([submit])).toBe(QUIZ_START);
    expect(run([submit, next])).toBe(QUIZ_START);
  });

  test('a submitted answer cannot change', () => {
    const submitted = run([pick(2), submit]);
    expect(run([pick(1)], submitted)).toBe(submitted);
  });

  test('next works only after submit', () => {
    const picked = run([pick(2)]);
    expect(run([next], picked)).toBe(picked);
    expect(run([submit, next], picked)).toEqual({ index: 1, picked: null, isSubmitted: false, answers: [2] });
  });

  test('a doubled submit or next changes nothing', () => {
    const submitted = run([pick(2), submit]);
    expect(run([submit], submitted)).toBe(submitted);
    const second = run([next], submitted);
    expect(run([next], second)).toBe(second);
  });
});

describe('the whole quiz', () => {
  test('it ends after the last question, with every answer in order', () => {
    const answers: Answer[] = [0, 1, 2, 3, 0];
    const beforeLast = run([pick(0), submit], answerAll(answers.slice(0, 4)));
    expect(isFinished(beforeLast, quiz)).toBe(false);
    const end = run([next], beforeLast);
    expect(isFinished(end, quiz)).toBe(true);
    expect(end.answers).toEqual(answers);
  });

  test('after the end, only a restart does something', () => {
    const end = answerAll(RIGHT);
    expect(run([pick(1), submit, next], end)).toBe(end);
    expect(run([restart], end)).toEqual(QUIZ_START);
  });

  test('a restart in the middle changes nothing, so a doubled "Try again" keeps the new pick', () => {
    const picked = run([pick(3)]);
    expect(run([restart], picked)).toBe(picked);
  });

  test('no event changes the state that it gets', () => {
    const frozen = Object.freeze({ ...QUIZ_START, picked: 1 as const, answers: Object.freeze([]) });
    expect(() => run([submit, next], frozen)).not.toThrow();
    expect(frozen.answers).toEqual([]);
  });
});

test('right answers are counted by their question', () => {
  expect(countCorrect(RIGHT, quiz)).toBe(5);
  expect(countCorrect(RIGHT.map((right, i) => (i < 2 ? (((right + 1) % 4) as Answer) : right)), quiz)).toBe(3);
  expect(countCorrect([], quiz)).toBe(0);
});

test.each([
  [5, 'Mastered'], [4, 'Mastered'], [3, 'Solid'], [2, 'Needs review'], [1, 'Needs review'], [0, 'Needs review'],
] as const)('%i of 5 is "%s"', (correct, band) => {
  expect(bandFor(correct)).toBe(band);
});
