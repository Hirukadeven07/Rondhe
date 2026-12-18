import { describe, expect, it } from '@jest/globals';

import { LAST_STEP, SUGGEST_STEPS, canLeaveStep, thanksLine, toggleTrait } from '../suggestSteps';

const empty = { what: '', why: '', hasPin: false };

describe('canLeaveStep', () => {
  it('asks for a name, then a reason, then a place', () => {
    expect(canLeaveStep(0, empty)).toBe(false);
    expect(canLeaveStep(0, { ...empty, what: 'the blue door' })).toBe(true);
    expect(canLeaveStep(1, { ...empty, what: 'the blue door' })).toBe(false);
    expect(canLeaveStep(1, { ...empty, why: 'it is the back of a cinema' })).toBe(true);
    expect(canLeaveStep(2, empty)).toBe(false);
    expect(canLeaveStep(2, { ...empty, hasPin: true })).toBe(true);
  });

  it('does not count blank space as an answer', () => {
    expect(canLeaveStep(0, { ...empty, what: '   ' })).toBe(false);
    expect(canLeaveStep(1, { ...empty, why: '\n ' })).toBe(false);
  });

  it('lets you send without a photo', () => {
    expect(SUGGEST_STEPS[LAST_STEP]).toBe('photo');
    expect(canLeaveStep(LAST_STEP, empty)).toBe(true);
  });

  it('has no step past the last', () => {
    expect(canLeaveStep(LAST_STEP + 1, { what: 'x', why: 'y', hasPin: true })).toBe(false);
  });
});

describe('toggleTrait', () => {
  it('adds in the order picked and removes on a second tap', () => {
    const one = toggleTrait([], 'hidden');
    const two = toggleTrait(one, 'oddly specific');
    expect(two).toEqual(['hidden', 'oddly specific']);
    expect(toggleTrait(two, 'hidden')).toEqual(['oddly specific']);
  });

  it('does not change the list it was given', () => {
    const picked = ['hidden'];
    toggleTrait(picked, 'a great view');
    expect(picked).toEqual(['hidden']);
  });
});

describe('thanksLine', () => {
  it('names the street when there is one', () => {
    expect(thanksLine('The Blue Door ', '5th lane')).toEqual({
      before: 'walks near 5th lane will now pass ',
      what: 'the blue door',
      after: '.',
    });
  });

  it('falls back to "nearby" without a street', () => {
    expect(thanksLine('the blue door', null).before).toBe('walks nearby will now pass ');
    expect(thanksLine('the blue door', '  ').before).toBe('walks nearby will now pass ');
  });
});
