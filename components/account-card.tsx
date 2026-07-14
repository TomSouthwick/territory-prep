"use client";

import { cn } from "@/lib/cn";
import { hqDisplayLabel } from "@/lib/territory";
import { isFullBrief, type Account } from "@/lib/types";

type Props = {
  account: Account;
  selected?: boolean;
  onSelect: () => void;
  onRerun?: () => void;
  delayClass?: string;
  /** Out-of-territory cards are not expandable. */
  interactive?: boolean;
};

const tierPill: Record<1 | 2 | 3, string> = {
  1: "badge shrink-0 bg-good/15 text-good",
  2: "badge shrink-0 bg-accent-dim text-accent",
  3: "badge shrink-0 bg-surface-2 text-muted",
};

export function AccountCard({
  account,
  selected,
  onSelect,
  onRerun,
  delayClass,
  interactive = true,
}: Props) {
  const { status, brief, companyName, errorMessage } = account;
  const loading = status === "queued" || status === "researching";
  const oot = status === "out_of_territory";
  const full = isFullBrief(brief);

  const className = cn(
    "w-full text-left rounded-3xl border bg-surface p-5 flex flex-col gap-3",
    "transition-[transform,border-color,box-shadow] duration-200 ease-out",
    interactive && "cursor-pointer hover:border-border-strong active:scale-[0.99]",
    !interactive && "cursor-default",
    selected && interactive
      ? "border-accent/50 shadow-[0_0_0_1px_var(--accent)]"
      : "border-border",
    status === "thin" && "border-warn/40",
    status === "error" && "border-bad/40",
    oot && "opacity-70 border-border bg-surface/60",
    delayClass
  );

  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[15px] font-semibold tracking-tight text-foreground">
          {companyName}
        </h3>
        {full && <span className={tierPill[brief.tier]}>Tier {brief.tier}</span>}
        {oot && (
          <span className="badge shrink-0 bg-surface-2 text-muted-2">
            Out of territory
          </span>
        )}
        {loading && (
          <span className="text-xs text-muted-2 shrink-0">Researching…</span>
        )}
      </div>

      {loading && (
        <div className="space-y-2 animate-pulse">
          <div className="h-8 w-14 rounded-lg bg-surface-2" />
          <div className="h-3 w-full rounded bg-surface-2" />
          <div className="h-3 w-3/4 rounded bg-surface-2" />
        </div>
      )}

      {oot && !loading && (
        <p className="text-sm text-muted">
          HQ:{" "}
          {hqDisplayLabel(
            account.hqCountryCode ?? brief?.hqCountryCode,
            account.hqCountry ?? brief?.hqCountry
          )}
        </p>
      )}

      {full && !loading && (
        <>
          <div className="flex items-baseline gap-1.5">
            <span className="tnum text-3xl font-semibold tracking-tight text-foreground leading-none">
              {brief.icpScore}
            </span>
            <span className="tnum text-sm text-muted-2">/5 ICP</span>
            {status === "thin" && (
              <span className="badge bg-warn/15 text-warn ml-auto">Thin</span>
            )}
          </div>
          <p className="text-sm text-muted leading-relaxed line-clamp-2">
            {brief.tierJustification}
          </p>
        </>
      )}

      {status === "error" && !brief && (
        <p className="text-sm text-bad leading-relaxed">
          {errorMessage ?? "Research failed"}
        </p>
      )}

      {(status === "error" || status === "thin") && onRerun && (
        <span
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onRerun();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              onRerun();
            }
          }}
          className="text-sm text-accent hover:underline self-start"
        >
          Re-run
        </span>
      )}
    </>
  );

  if (!interactive) {
    return <div className={className}>{body}</div>;
  }

  return (
    <button type="button" onClick={onSelect} className={className}>
      {body}
    </button>
  );
}
