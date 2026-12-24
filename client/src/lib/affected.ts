import type { AffectedLevel } from '@/types/affected';

export type AffectedTone = 'strong' | 'medium' | 'weak' | 'neutral';

export function levelLabel(level: AffectedLevel): string {
  const labels: Record<AffectedLevel, string> = {
    high: 'Directly affected',
    moderate: 'Likely affected',
    low: 'Slightly affected',
    none: 'No link in recent news',
    unclear: 'Effect not clear yet',
  };

  return labels[level];
}

export function levelTone(level: AffectedLevel): AffectedTone {
  const tones: Record<AffectedLevel, AffectedTone> = {
    high: 'strong',
    moderate: 'medium',
    low: 'weak',
    none: 'neutral',
    unclear: 'neutral',
  };

  return tones[level];
}

export function cleanSubject(q: string): string {
  return q.trim().replace(/\s+/g, ' ').slice(0, 60);
}

