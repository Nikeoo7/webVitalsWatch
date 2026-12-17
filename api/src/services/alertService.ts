import { AlertModel } from '../models/Alert';
import type { AlertType } from '../models/Alert';
import { MeasurementModel } from '../models/Measurement';
import type { SiteDoc } from '../models/Site';
import { formatMetric, METRIC_KEYS, METRIC_LABEL, rate } from '../utils/vitals';
import type { MetricKey } from '../utils/vitals';

export const ALERT_RULES = {
  regressionPercent: 20, // alert when a metric is this much worse than usual...
  baselineRuns: 5, // ..."usual" = the average of this many previous successful checks
  minBaselineRuns: 3, // need at least this many before judging anything
  downAfterFailures: 2, // failed checks in a row that count as "down"
  cooldownHours: 24, // no repeat alert for the same site and metric within this time
} as const;

// Tiny changes are noise: a regression must also exceed this absolute amount.
const MIN_ABSOLUTE_CHANGE: Record<MetricKey, number> = {
  lcp: 200, // ms
  tbt: 50, // ms
  cls: 0.02,
  performanceScore: 5, // points
};

export interface RunLike {
  id: string;
  status: string;
  timestamp: Date;
  error?: string | null;
  lcp?: number | null;
  tbt?: number | null;
  cls?: number | null;
  performanceScore?: number | null;
}

export interface AlertDraft {
  type: AlertType;
  metric?: MetricKey;
  message: string;
  before?: number;
  after?: number;
}

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/**
 * Pure decision logic: given the newest run and the history (newest first, including the newest),
 * which alerts should exist? No database access here, so it is easy to test.
 */
export function buildDrafts(siteName: string, newest: RunLike, recent: RunLike[]): AlertDraft[] {
  const drafts: AlertDraft[] = [];

  // --- the site could not be measured ---
  if (newest.status === 'failed') {
    let streak = 0;
    for (const run of recent) {
      if (run.status !== 'failed') break;
      streak++;
    }
    // "===" so we alert once, when the streak reaches the limit, not on every further failure
    if (streak === ALERT_RULES.downAfterFailures) {
      drafts.push({
        type: 'down',
        message: `${siteName} could not be measured ${streak} times in a row. Latest problem: ${newest.error ?? 'unknown'}`,
      });
    }
    return drafts;
  }

  // --- the site was measured: compare with its recent history ---
  const previous = recent.filter((run) => run.id !== newest.id && run.status === 'success');
  if (previous.length < ALERT_RULES.minBaselineRuns) return drafts;

  const baselineRuns = previous.slice(0, ALERT_RULES.baselineRuns);
  const lastRun = previous[0];

  for (const metric of METRIC_KEYS) {
    const value = newest[metric];
    if (value === null || value === undefined) continue;

    const history = baselineRuns
      .map((run) => run[metric])
      .filter((v): v is number => typeof v === 'number');
    if (history.length < ALERT_RULES.minBaselineRuns) continue;

    const baseline = mean(history);
    const label = METRIC_LABEL[metric];

    // 1) moved into Google's "poor" range
    const lastValue = lastRun[metric];
    const ratingBefore = typeof lastValue === 'number' ? rate(metric, lastValue) : null;
    if (rate(metric, value) === 'poor' && ratingBefore !== null && ratingBefore !== 'poor') {
      drafts.push({
        type: 'poor',
        metric,
        before: baseline,
        after: value,
        message: `${label} moved into the poor range: ${formatMetric(metric, value)} (recent average ${formatMetric(metric, baseline)})`,
      });
      continue; // one alert per metric per check
    }

    // 2) clearly worse than usual
    const worseBy = metric === 'performanceScore' ? baseline - value : value - baseline;
    const percent = baseline > 0 ? (worseBy / baseline) * 100 : worseBy > 0 ? Infinity : 0;
    if (worseBy >= MIN_ABSOLUTE_CHANGE[metric] && percent >= ALERT_RULES.regressionPercent) {
      const how = Number.isFinite(percent) ? `${Math.round(percent)}% worse` : 'worse';
      drafts.push({
        type: 'regression',
        metric,
        before: baseline,
        after: value,
        message: `${label} is ${formatMetric(metric, value)}, ${how} than the recent average (${formatMetric(metric, baseline)})`,
      });
    }
  }

  return drafts;
}

async function isDuplicate(site: SiteDoc, draft: AlertDraft): Promise<boolean> {
  const since = new Date(Date.now() - ALERT_RULES.cooldownHours * 60 * 60 * 1000);
  const existing = await AlertModel.exists({
    site: site._id,
    type: draft.type,
    metric: draft.metric ?? null, // null also matches alerts that have no metric
    $or: [{ readAt: null }, { createdAt: { $gte: since } }],
  });
  return existing !== null;
}

/** Called after every check. Returns how many new alerts were created. */
export async function evaluateAlerts(site: SiteDoc, newest: RunLike): Promise<number> {
  if (site.alertsEnabled === false) return 0;

  const recent = await MeasurementModel.find({
    site: site._id,
    timestamp: { $lte: newest.timestamp },
  })
    .sort({ timestamp: -1 })
    .limit(20);

  let created = 0;
  for (const draft of buildDrafts(site.name, newest, recent)) {
    if (await isDuplicate(site, draft)) continue;
    await AlertModel.create({
      user: site.user,
      site: site._id,
      siteName: site.name,
      type: draft.type,
      metric: draft.metric,
      message: draft.message,
      before: draft.before,
      after: draft.after,
    });
    created++;
  }
  return created;
}
