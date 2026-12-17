import { describe, expect, it } from 'vitest';
import { buildDrafts } from '../../src/services/alertService';
import type { RunLike } from '../../src/services/alertService';

// ---- small helpers so each test reads like a sentence ----

let counter = 0;
const nextId = () => `run-${++counter}`;

/** A successful run. The defaults are a healthy site; override only what the test is about. */
const ok = (values: Partial<RunLike> = {}): RunLike => ({
  id: nextId(),
  status: 'success',
  timestamp: new Date(),
  lcp: 2400,
  tbt: 180,
  cls: 0.05,
  performanceScore: 88,
  ...values,
});

const failed = (error = 'Timeout'): RunLike => ({
  id: nextId(),
  status: 'failed',
  timestamp: new Date(),
  error,
});

const steady = (count: number, values: Partial<RunLike> = {}) =>
  Array.from({ length: count }, () => ok(values));

/** buildDrafts wants the history newest first, with the newest run at position 0. */
const evaluate = (newest: RunLike, older: RunLike[]) =>
  buildDrafts('Shop', newest, [newest, ...older]);

const labels = (drafts: ReturnType<typeof evaluate>) =>
  drafts.map((d) => `${d.type}:${d.metric ?? '-'}`).sort();

// ---- tests ----

describe('buildDrafts: "down" alerts', () => {
  it('does nothing for a single failure (could be a one-off glitch)', () => {
    expect(evaluate(failed(), steady(5))).toEqual([]);
  });

  it('creates one "down" alert when the failure streak reaches 2', () => {
    const drafts = evaluate(failed('Chrome crashed'), [failed(), ...steady(3)]);

    expect(drafts).toHaveLength(1);
    expect(drafts[0].type).toBe('down');
    expect(drafts[0].metric).toBeUndefined();
    expect(drafts[0].message).toContain('Shop');
    expect(drafts[0].message).toContain('2 times');
    expect(drafts[0].message).toContain('Chrome crashed');
  });

  it('does not repeat the alert on the 3rd failure in a row', () => {
    expect(evaluate(failed(), [failed(), failed(), ...steady(3)])).toEqual([]);
  });

  it('does not count failures that a success interrupted', () => {
    expect(evaluate(failed(), [ok(), failed(), ...steady(3)])).toEqual([]);
  });
});

describe('buildDrafts: how much history is needed', () => {
  it('stays quiet with fewer than 3 earlier successful runs, however bad the new one is', () => {
    expect(evaluate(ok({ lcp: 9000 }), steady(2))).toEqual([]);
  });

  it('judges the run once 3 earlier successful runs exist', () => {
    expect(labels(evaluate(ok({ lcp: 9000 }), steady(3)))).toContain('poor:lcp');
  });

  it('ignores failed runs when building the baseline', () => {
    const older = [failed(), ok(), ok(), ok()];
    expect(labels(evaluate(ok({ lcp: 9000 }), older))).toContain('poor:lcp');
  });

  it('uses only the 5 most recent successful runs as the baseline', () => {
    // 5 recent runs at 2400 ms, then 5 much older runs at 9000 ms that must be ignored
    const older = [...steady(5, { lcp: 2400 }), ...steady(5, { lcp: 9000 })];
    const drafts = evaluate(ok({ lcp: 3100 }), older);

    const lcp = drafts.find((d) => d.metric === 'lcp');
    expect(lcp?.type).toBe('regression');
    expect(lcp?.before).toBe(2400); // would be higher if the old 9000 ms runs were counted
  });
});

describe('buildDrafts: moved into the "poor" range', () => {
  it('alerts when LCP crosses into poor, and reports baseline and new value', () => {
    const drafts = evaluate(ok({ lcp: 4800 }), steady(5));

    expect(drafts).toHaveLength(1); // one alert per metric: "poor" replaces "regression"
    expect(drafts[0]).toMatchObject({ type: 'poor', metric: 'lcp', before: 2400, after: 4800 });
    expect(drafts[0].message).toContain('LCP');
  });

  it('treats exactly the threshold value as not poor', () => {
    // 4000 ms is still "needs work", so this is reported as a plain regression
    const drafts = evaluate(ok({ lcp: 4000 }), steady(5));
    expect(labels(drafts)).toEqual(['regression:lcp']);
  });

  it('does not say "poor" again when the previous run was already poor', () => {
    const drafts = evaluate(ok({ lcp: 5600 }), steady(5, { lcp: 4500 }));
    expect(labels(drafts)).toEqual(['regression:lcp']); // still 24% worse than usual
  });

  it('works for the score, where lower is worse', () => {
    const drafts = evaluate(ok({ performanceScore: 40 }), steady(5));
    expect(labels(drafts)).toEqual(['poor:performanceScore']);
  });
});

describe('buildDrafts: regressions (worse than usual)', () => {
  it('alerts when a metric is 20% or more worse than the recent average', () => {
    // 3000 vs 2400 = +600 ms = 25%, and 3000 ms is not yet "poor"
    expect(labels(evaluate(ok({ lcp: 3000 }), steady(5)))).toEqual(['regression:lcp']);
  });

  it('stays quiet below 20%', () => {
    // 2800 vs 2400 = +400 ms = 16.7%
    expect(evaluate(ok({ lcp: 2800 }), steady(5))).toEqual([]);
  });

  it('ignores huge percentages that are tiny in absolute terms', () => {
    // CLS 0.001 -> 0.003 is 200% worse but only 0.002 in absolute terms (minimum is 0.02)
    expect(evaluate(ok({ cls: 0.003 }), steady(5, { cls: 0.001 }))).toEqual([]);
  });

  it('alerts when the score drops by 20% or more', () => {
    // 88 -> 70 is 18 points = 20.5%, and 70 is "needs work", not poor
    const drafts = evaluate(ok({ performanceScore: 70 }), steady(5));
    expect(labels(drafts)).toEqual(['regression:performanceScore']);
  });

  it('never alerts about an improvement', () => {
    expect(evaluate(ok({ lcp: 1200, tbt: 50, cls: 0.01, performanceScore: 98 }), steady(5))).toEqual(
      [],
    );
  });

  it('skips a metric that is missing from the new run instead of crashing', () => {
    expect(evaluate(ok({ lcp: null }), steady(5))).toEqual([]);
  });

  it('stays quiet for a steady site', () => {
    expect(evaluate(ok(), steady(5))).toEqual([]);
  });
});

describe('buildDrafts: the demo-seed scenario (same numbers as npm run demo:seed)', () => {
  it('produces exactly the 4 alerts described in the README', () => {
    // six normal days, oldest first, as in seedDemo.ts
    const normal = [
      { lcp: 2380, tbt: 170, cls: 0.04, performanceScore: 89 },
      { lcp: 2450, tbt: 190, cls: 0.05, performanceScore: 88 },
      { lcp: 2410, tbt: 180, cls: 0.05, performanceScore: 88 },
      { lcp: 2520, tbt: 200, cls: 0.06, performanceScore: 87 },
      { lcp: 2400, tbt: 175, cls: 0.05, performanceScore: 89 },
      { lcp: 2430, tbt: 185, cls: 0.05, performanceScore: 88 },
    ].map((values) => ok(values));
    const newestFirst = [...normal].reverse();

    const bad = ok({ lcp: 4800, tbt: 720, cls: 0.18, performanceScore: 52 });

    expect(labels(evaluate(bad, newestFirst))).toEqual([
      'poor:lcp',
      'poor:tbt',
      'regression:cls',
      'regression:performanceScore',
    ]);
  });
});
