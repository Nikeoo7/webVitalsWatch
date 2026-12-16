import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import type { Metrics, PerformanceProvider, Strategy } from './types';

interface Audit {
  numericValue?: number;
}
interface LighthouseResult {
  lhr: {
    audits: Record<string, Audit | undefined>;
    categories: { performance?: { score: number | null } };
    runtimeError?: { code: string; message: string };
  };
}
type LighthouseFn = (
  url: string,
  flags: object,
  config?: object,
) => Promise<LighthouseResult | undefined>;
interface ChromeInstance {
  port: number;
  kill(): Promise<void> | void;
}

// Lighthouse and chrome-launcher are ESM-only packages. A dynamic import() lets our CommonJS code
// load them. The names are variables so TypeScript does not need their type definitions here.
async function load(strategy: Strategy) {
  const lighthouseName = 'lighthouse';
  const launcherName = 'chrome-launcher';
  const desktopConfigName = 'lighthouse/core/config/desktop-config.js';

  const lighthouse = (await import(lighthouseName)).default as LighthouseFn;
  const chromeLauncher = (await import(launcherName)) as {
    launch(opts: { chromeFlags: string[] }): Promise<ChromeInstance>;
  };
  const desktopConfig =
    strategy === 'desktop' ? ((await import(desktopConfigName)).default as object) : undefined;

  return { lighthouse, chromeLauncher, desktopConfig };
}

function required(value: number | null | undefined, label: string): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new AppError(502, `Lighthouse did not return ${label} for this page`);
  }
  return value;
}

export const lighthouseProvider: PerformanceProvider = {
  name: 'lighthouse',

  async run(url, strategy) {
    const { lighthouse, chromeLauncher, desktopConfig } = await load(strategy);

    let chrome: ChromeInstance;
    try {
      chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new'] });
    } catch {
      throw new AppError(503, 'Could not start Chrome. Is Google Chrome installed? (see CHROME_PATH)');
    }

    let timer: NodeJS.Timeout | undefined;
    try {
      const run = lighthouse(
        url,
        { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'] },
        desktopConfig,
      );
      run.catch(() => undefined); // if we time out first, don't leave an unhandled rejection behind
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new AppError(504, 'The check took too long and was stopped')),
          env.LIGHTHOUSE_TIMEOUT_MS,
        );
      });

      const result = await Promise.race([run, timeout]);
      if (!result) throw new AppError(502, 'Lighthouse returned no result');

      const { lhr } = result;
      if (lhr.runtimeError) {
        throw new AppError(502, `The page could not be loaded: ${lhr.runtimeError.message}`);
      }

      const audit = (id: string) => lhr.audits[id]?.numericValue;
      const score = required(lhr.categories.performance?.score, 'a performance score');

      const metrics: Metrics = {
        performanceScore: Math.round(score * 100),
        lcp: Math.round(required(audit('largest-contentful-paint'), 'LCP')),
        tbt: Math.round(required(audit('total-blocking-time'), 'TBT')),
        cls: Number(required(audit('cumulative-layout-shift'), 'CLS').toFixed(3)),
        fcp: Math.round(required(audit('first-contentful-paint'), 'FCP')),
      };
      return metrics;
    } finally {
      clearTimeout(timer);
      await chrome.kill();
    }
  },
};
