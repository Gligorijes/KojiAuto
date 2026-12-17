import { formatDecimal } from "@/lib/format";

/** Five stars filled to the nearest whole star, with an accessible numeric label. */
export function RatingStars({
  value,
  className = "",
}: {
  value: number | null;
  className?: string;
}) {
  const rounded = value === null ? 0 : Math.round(value);
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[13px] leading-none ${className}`}
      role="img"
      aria-label={value === null ? "Nema ocene" : `Ocena ${formatDecimal(value)} od 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star} aria-hidden className={star <= rounded ? "text-ember" : "text-line"}>
          ★
        </span>
      ))}
    </span>
  );
}
