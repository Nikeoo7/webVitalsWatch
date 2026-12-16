import { ratingLabel, ratingStyles } from "@/lib/vitals";
import type { Rating } from "@/lib/vitals";

export function MetricTile({
  label,
  value,
  rating,
}: {
  label: string;
  value: string;
  rating: Rating | null;
}) {
  const style = rating ? ratingStyles[rating] : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400";

  return (
    <div className={`rounded-lg px-3 py-2 ${style}`}>
      <p className="text-xs opacity-80">{label}</p>
      <p className="mt-0.5 text-lg font-semibold leading-tight">{value}</p>
      {/* The text label means colour is never the only signal */}
      <p className="text-xs">{rating ? ratingLabel[rating] : "No data"}</p>
    </div>
  );
}
