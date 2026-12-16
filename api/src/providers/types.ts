export type Strategy = 'mobile' | 'desktop';

export interface Metrics {
  performanceScore: number; // 0-100
  lcp: number; // ms
  tbt: number; // ms
  cls: number;
  fcp: number; // ms
}

/** Anything that can measure a URL. Today: local Lighthouse. Tomorrow: PageSpeed Insights API. */
export interface PerformanceProvider {
  name: string;
  run(url: string, strategy: Strategy): Promise<Metrics>;
}
