export type Rating = "good" | "needs-work" | "poor";

// Google's published thresholds for Core Web Vitals (and Lighthouse for TBT).
const THRESHOLDS = {
  lcp: { good: 2500, poor: 4000 }, // ms
  tbt: { good: 200, poor: 600 }, // ms
  cls: { good: 0.1, poor: 0.25 },
} as const;

export function rateMetric(metric: keyof typeof THRESHOLDS, value: number | null): Rating | null {
  if (value === null) return null;
  const t = THRESHOLDS[metric];
  if (value <= t.good) return "good";
  if (value <= t.poor) return "needs-work";
  return "poor";
}

export function rateScore(score: number | null): Rating | null {
  if (score === null) return null;
  if (score >= 90) return "good";
  if (score >= 50) return "needs-work";
  return "poor";
}

export const ratingLabel: Record<Rating, string> = {
  good: "Good",
  "needs-work": "Needs work",
  poor: "Poor",
};

export const ratingStyles: Record<Rating, string> = {
  good: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  "needs-work": "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  poor: "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300",
};

export const formatSeconds = (ms: number | null) =>
  ms === null ? "-" : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;

export const formatMs = (ms: number | null) => (ms === null ? "-" : `${ms} ms`);

export const formatCls = (cls: number | null) => (cls === null ? "-" : String(Number(cls.toFixed(3))));

export const formatScore = (score: number | null) => (score === null ? "-" : String(score));
