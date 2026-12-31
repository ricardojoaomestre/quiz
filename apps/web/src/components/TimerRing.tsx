export function TimerRing({ remaining, total }: { remaining: number | null; total: number }) {
  if (remaining === null) return null;
  const safeTotal = Math.max(total, 1);
  const pct = Math.max(0, Math.min(1, remaining / safeTotal));
  const r = 28;
  const c = 2 * Math.PI * r;
  const warn = remaining <= 5;
  return (
    <div className={"timer-ring" + (warn ? " is-warn" : "")} aria-label={remaining + " segundos"}>
      <svg viewBox="0 0 72 72" width="72" height="72">
        <circle cx="36" cy="36" r={r} fill="none" stroke="#E2E8F0" strokeWidth="6" />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          stroke={warn ? "#FF6B6B" : "#3B5BDB"}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform="rotate(-90 36 36)"
        />
      </svg>
      <span className="timer-num">{remaining}</span>
    </div>
  );
}
