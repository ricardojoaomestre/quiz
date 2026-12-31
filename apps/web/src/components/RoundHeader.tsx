import { challengeMeta } from "@/lib/challengeMeta";

export function RoundHeader({
  index,
  total,
  type,
  variant,
}: {
  index: number;
  total: number;
  type: string;
  variant: "tv" | "phone";
}) {
  const meta = challengeMeta(type);
  const current = index + 1;
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  return (
    <div className={"round-head round-head-" + variant} data-testid="round-header">
      <div className="round-progress">
        <p className="round-progress-label num">
          Ronda {current}/{total}
        </p>
        <div
          className="round-progress-track"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={current}
          aria-label={"Ronda " + current + " de " + total}
        >
          <span className="round-progress-fill" style={{ width: pct + "%" }} />
        </div>
      </div>
      <p className={"challenge-chip chip-" + meta.tone} data-testid="challenge-chip">
        <span className="challenge-chip-icon" aria-hidden="true">
          {meta.icon}
        </span>
        <span>{meta.label}</span>
      </p>
    </div>
  );
}
