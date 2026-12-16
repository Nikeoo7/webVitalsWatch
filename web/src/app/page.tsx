import { LandingActions } from "@/components/landing-actions";
import { Logo } from "@/components/logo";

const features = [
  {
    title: "Real Lighthouse data",
    text: "Every check loads your page in a real browser and records LCP, TBT, CLS and the performance score.",
  },
  {
    title: "History, not snapshots",
    text: "Results are stored over time, so you see the trend and the exact day a page got slower.",
  },
  {
    title: "Automatic checks",
    text: "Sites are measured on a schedule. Failed runs are retried and saved, so downtime shows up too.",
  },
];

export default function Home() {
  return (
    <>
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
        <Logo />
        <LandingActions />
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4">
        <section className="grid items-center gap-12 py-16 md:grid-cols-2 md:py-24">
          <div>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Know when your site gets slower, before your users do.
            </h1>
            <p className="mt-5 max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
              WebVitals Watch measures the Core Web Vitals of your pages on a schedule and keeps the
              history, so a slow release never goes unnoticed.
            </p>
            <div className="mt-8">
              <LandingActions size="large" />
            </div>
          </div>

          <figure className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <svg viewBox="0 0 320 130" className="w-full" role="img" aria-label="Example chart of LCP improving over time">
              <g className="stroke-zinc-200 dark:stroke-zinc-800" strokeWidth="1">
                <line x1="0" y1="20" x2="320" y2="20" />
                <line x1="0" y1="60" x2="320" y2="60" />
                <line x1="0" y1="100" x2="320" y2="100" />
              </g>
              <line x1="0" y1="85" x2="320" y2="85" strokeDasharray="4 4" className="stroke-emerald-500/60" />
              <polyline
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-emerald-600"
                points="4,22 44,28 84,36 124,58 164,70 204,78 244,90 284,95 316,97"
              />
            </svg>
            <figcaption className="mt-3 flex justify-between text-xs text-zinc-500">
              <span>Example: LCP trend after a performance fix</span>
              <span className="text-emerald-600">dashed line: target</span>
            </figcaption>
          </figure>
        </section>

        <section className="grid gap-4 pb-20 sm:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <h2 className="font-medium">{feature.title}</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{feature.text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-zinc-200 py-6 text-center text-sm text-zinc-500 dark:border-zinc-800">
        WebVitals Watch, a portfolio project
      </footer>
    </>
  );
}
