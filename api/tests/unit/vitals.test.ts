import { describe, expect, it } from 'vitest';
import { formatMetric, rate } from '../../src/utils/vitals';

describe('rate (Google thresholds)', () => {
  it('rates LCP: good up to 2500 ms, poor above 4000 ms', () => {
    expect(rate('lcp', 2500)).toBe('good');
    expect(rate('lcp', 2501)).toBe('needs-work');
    expect(rate('lcp', 4000)).toBe('needs-work');
    expect(rate('lcp', 4001)).toBe('poor');
  });

  it('rates TBT: good up to 200 ms, poor above 600 ms', () => {
    expect(rate('tbt', 200)).toBe('good');
    expect(rate('tbt', 201)).toBe('needs-work');
    expect(rate('tbt', 600)).toBe('needs-work');
    expect(rate('tbt', 601)).toBe('poor');
  });

  it('rates CLS: good up to 0.1, poor above 0.25', () => {
    expect(rate('cls', 0.1)).toBe('good');
    expect(rate('cls', 0.11)).toBe('needs-work');
    expect(rate('cls', 0.25)).toBe('needs-work');
    expect(rate('cls', 0.26)).toBe('poor');
  });

  it('rates the score the other way round: higher is better', () => {
    expect(rate('performanceScore', 90)).toBe('good');
    expect(rate('performanceScore', 89)).toBe('needs-work');
    expect(rate('performanceScore', 50)).toBe('needs-work');
    expect(rate('performanceScore', 49)).toBe('poor');
  });
});

describe('formatMetric', () => {
  it('shows LCP in seconds from 1000 ms, otherwise in ms', () => {
    expect(formatMetric('lcp', 2400)).toBe('2.4 s');
    expect(formatMetric('lcp', 800)).toBe('800 ms');
  });

  it('rounds TBT, trims CLS and shows the score out of 100', () => {
    expect(formatMetric('tbt', 186.4)).toBe('186 ms');
    expect(formatMetric('cls', 0.05234)).toBe('0.052');
    expect(formatMetric('performanceScore', 87.6)).toBe('88/100');
  });
});
