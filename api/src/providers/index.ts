import { lighthouseProvider } from './lighthouseProvider';
import type { PerformanceProvider } from './types';

// The rest of the app only knows "a provider". To add the PageSpeed Insights API later,
// write one more file that implements PerformanceProvider and return it here.
export function getProvider(): PerformanceProvider {
  return lighthouseProvider;
}
