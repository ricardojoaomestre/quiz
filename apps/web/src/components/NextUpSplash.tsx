import { challengeMeta } from "@/lib/challengeMeta";
import { TimerRing } from "@/components/TimerRing";

export function NextUpSplash({
  index,
  total,
  type,
  remaining,
  budget,
  variant,
}: {
  index: number;
  total: number;
  type: string;
  remaining: number | null;
  budget: number;
  variant: "tv" | "phone";
}) {
  const meta = challengeMeta(type);
  return (
    <div className={"next-up next-up-" + variant + " chip-" + meta.tone} data-testid="next-up">
      <p className="next-up-kicker">A seguir</p>
      <div className="next-up-card">
        <span className="next-up-icon" aria-hidden="true">
          {meta.icon}
        </span>
        <h2 className="next-up-label">{meta.label}</h2>
        <p className="next-up-round num">
          Ronda {index + 1}/{total}
        </p>
      </div>
      <TimerRing remaining={remaining} total={budget} warnBelow={0} />
    </div>
  );
}
