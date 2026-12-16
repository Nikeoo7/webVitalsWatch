let queue: Promise<unknown> = Promise.resolve();

/** Runs tasks one at a time. Lighthouse needs the CPU to itself to give trustworthy numbers. */
export function runExclusive<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(() => task());
  queue = result.catch(() => undefined);
  return result;
}
