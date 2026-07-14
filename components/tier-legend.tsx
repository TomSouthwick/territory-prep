import { TIERS } from "@/lib/tiers";

export function TierLegend() {
  return (
    <section aria-label="Territory tier definitions" className="space-y-4">
      <h2 className="text-lg font-semibold tracking-tight text-foreground">
        How we segment
      </h2>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {TIERS.map((t) => (
          <div
            key={t.tier}
            className="flex-1 min-w-[200px] rounded-2xl border border-border bg-surface px-4 py-3.5"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span
                className={
                  t.tier === 1
                    ? "badge shrink-0 bg-good/15 text-good"
                    : t.tier === 2
                      ? "badge shrink-0 bg-accent-dim text-accent"
                      : "badge shrink-0 bg-surface-2 text-muted"
                }
              >
                Tier {t.tier}
              </span>
              <span className="text-sm font-medium text-foreground truncate">
                {t.label}
              </span>
            </div>
            <p className="text-sm text-muted leading-relaxed">{t.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
