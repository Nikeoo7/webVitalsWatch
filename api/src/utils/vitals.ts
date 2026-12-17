export type MetricKey = 'lcp' | 'tbt' | 'cls' | 'performanceScore';
export type Rating = 'good' | 'needs-work' | 'poor';

export const METRIC_KEYS: MetricKey[] = ['lcp', 'tbt', 'cls', 'performanceScore'];

export const METRIC_LABEL: Record<MetricKey, string> = {
  lcp: 'LCP',
  tbt: 'TBT',
  cls: 'CLS',
  performanceScore: 'Performance score',
};

// Google's published thresholds (the web app uses the same numbers).
const THRESHOLDS = {
  lcp: { good: 2500, poor: 4000 }, // ms
  tbt: { good: 200, poor: 600 }, // ms
  cls: { good: 0.1, poor: 0.25 },
} as const;

export function rate(metric: MetricKey, value: number): Rating {
  if (metric === 'performanceScore') {
    return value >= 90 ? 'good' : value >= 50 ? 'needs-work' : 'poor';
  }
  const t = THRESHOLDS[metric];
  return value <= t.good ? 'good' : value <= t.poor ? 'needs-work' : 'poor';
}

export function formatMetric(metric: MetricKey, value: number): string {
  switch (metric) {
    case 'lcp':
      return value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ms`;
    case 'tbt':
      return `${Math.round(value)} ms`;
    case 'cls':
      return String(Number(value.toFixed(3)));
    case 'performanceScore':
      return `${Math.round(value)}/100`;
  }
}
