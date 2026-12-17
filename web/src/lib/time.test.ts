import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { timeAgo } from './time';

describe('timeAgo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-10T12:00:00Z')); // "now" is fixed so results never change
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

  it("says 'just now' for the last minute", () => {
    expect(timeAgo(ago(20 * 1000))).toBe('just now');
  });

  it('uses minutes, hours and days', () => {
    expect(timeAgo(ago(5 * 60 * 1000))).toBe('5 minutes ago');
    expect(timeAgo(ago(2 * 60 * 60 * 1000))).toBe('2 hours ago');
    expect(timeAgo(ago(3 * 24 * 60 * 60 * 1000))).toBe('3 days ago');
  });

  it("says 'yesterday' for one day ago", () => {
    expect(timeAgo(ago(24 * 60 * 60 * 1000))).toBe('yesterday');
  });
});
