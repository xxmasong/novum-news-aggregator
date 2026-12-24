import { describe, expect, it } from 'vitest';
import { areaLabel, deadlineLabel, inTen, likelihoodWord, notChance, recordSentence } from './forecast';

describe('likelihood words', () => {
  it('labels a chance below 0.15 very unlikely', () => expect(likelihoodWord(0.14)).toBe('Very unlikely'));
  it('starts unlikely at 0.15', () => expect(likelihoodWord(0.15)).toBe('Unlikely'));
  it('starts less likely than not at 0.35', () => expect(likelihoodWord(0.35)).toBe('Less likely than not'));
  it('starts about as likely as not at 0.5', () => expect(likelihoodWord(0.5)).toBe('About as likely as not'));
  it('starts likely at 0.65', () => expect(likelihoodWord(0.65)).toBe('Likely'));
  it('starts very likely at 0.85', () => expect(likelihoodWord(0.85)).toBe('Very likely'));
});

describe('chances in ten', () => {
  it('rounds to the nearest chance in ten', () => expect(inTen(0.74)).toBe('7 in 10'));
  it('clamps zero to one', () => expect(inTen(0)).toBe('1 in 10'));
  it('clamps one to nine', () => expect(inTen(1)).toBe('9 in 10'));
  it('states the chance of the opposite outcome', () => expect(notChance(0.7)).toBe("3 in 10 it won't happen"));
});

describe('area labels', () => {
  it('labels prices', () => expect(areaLabel('prices')).toBe('Prices'));
  it('labels money', () => expect(areaLabel('money')).toBe('Money'));
  it('labels markets', () => expect(areaLabel('markets')).toBe('Companies and markets'));
  it('labels weather', () => expect(areaLabel('weather')).toBe('Weather'));
  it('labels jobs', () => expect(areaLabel('jobs')).toBe('Jobs and work'));
  it('labels events', () => expect(areaLabel('events')).toBe('World events'));
});

describe('deadline labels', () => {
  const now = new Date('2026-12-24T12:00:00Z');

  it('labels the same UTC day today', () => expect(deadlineLabel('2026-12-24T23:00:00Z', now)).toBe('today'));
  it('labels the next UTC day tomorrow', () => expect(deadlineLabel('2026-12-25T01:00:00Z', now)).toBe('tomorrow'));
  it('formats a later date', () => expect(deadlineLabel('2026-12-27T12:00:00Z', now)).toBe('by Sun, Dec 27'));
});

describe('record sentence', () => {
  it('describes settled likely calls', () => {
    expect(recordSentence({ likely_total: 20, likely_hit: 14 })).toBe("Of our last 20 'likely' calls, 14 happened.");
  });

  it('explains an empty record', () => {
    expect(recordSentence({ likely_total: 0, likely_hit: 0 })).toBe(
      'No forecasts have been settled yet. The first results appear when their deadlines pass.',
    );
  });
});
