import { describe, expect, it } from 'vitest';
import { cleanSubject, levelLabel, levelTone } from './affected';

describe('levelLabel', () => {
  it('labels high', () => expect(levelLabel('high')).toBe('Directly affected'));
  it('labels moderate', () => expect(levelLabel('moderate')).toBe('Likely affected'));
  it('labels low', () => expect(levelLabel('low')).toBe('Slightly affected'));
  it('labels none', () => expect(levelLabel('none')).toBe('No link in recent news'));
  it('labels unclear', () => expect(levelLabel('unclear')).toBe('Effect not clear yet'));
});

describe('levelTone', () => {
  it('tones high', () => expect(levelTone('high')).toBe('strong'));
  it('tones moderate', () => expect(levelTone('moderate')).toBe('medium'));
  it('tones low', () => expect(levelTone('low')).toBe('weak'));
  it('tones none', () => expect(levelTone('none')).toBe('neutral'));
  it('tones unclear', () => expect(levelTone('unclear')).toBe('neutral'));
});

describe('cleanSubject', () => {
  it('trims and collapses spaces', () => expect(cleanSubject('  Cebu   Pacific  ')).toBe('Cebu Pacific'));
  it('limits the result to 60 characters', () => expect(cleanSubject('x'.repeat(80))).toHaveLength(60));
});

