"use client";

import * as React from "react";
import { AccountCard } from "@/components/account-card";
import { RunnerGame } from "@/components/runner-game";
import { Button } from "@/components/ui/button";
import { TIERS } from "@/lib/tiers";
import { isFullBrief, type Account, type Tier } from "@/lib/types";

type Props = {
  accounts: Account[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRerun: (id: string) => void;
};

function sortInTier(a: Account, b: Account): number {
  const sa = isFullBrief(a.brief) ? a.brief.icpScore : 0;
  const sb = isFullBrief(b.brief) ? b.brief.icpScore : 0;
  if (sb !== sa) return sb - sa;
  return a.companyName.localeCompare(b.companyName);
}

function groupAccounts(accounts: Account[]): {
  pending: Account[];
  tiers: Record<Tier, Account[]>;
  outOfTerritory: Account[];
} {
  const tiers: Record<Tier, Account[]> = { 1: [], 2: [], 3: [] };
  const pending: Account[] = [];
  const outOfTerritory: Account[] = [];

  for (const a of accounts) {
    if (a.status === "out_of_territory") {
      outOfTerritory.push(a);
    } else if (isFullBrief(a.brief)) {
      tiers[a.brief.tier].push(a);
    } else {
      pending.push(a);
    }
  }

  for (const t of [1, 2, 3] as Tier[]) {
    tiers[t].sort(sortInTier);
  }
  outOfTerritory.sort((a, b) => a.companyName.localeCompare(b.companyName));

  return { pending, tiers, outOfTerritory };
}

const delays = [
  "animate-fade-up",
  "animate-fade-up-delay-1",
  "animate-fade-up-delay-2",
  "animate-fade-up-delay-3",
];

export function TerritoryMap({
  accounts,
  selectedId,
  onSelect,
  onRerun,
}: Props) {
  const { pending, tiers, outOfTerritory } = groupAccounts(accounts);
  const waiting = accounts.some(
    (a) => a.status === "queued" || a.status === "researching"
  );
  const [gameOpen, setGameOpen] = React.useState(false);

  if (accounts.length === 0) {
    return null;
  }

  let delayIndex = 0;

  return (
    <section className="space-y-8 animate-fade-up">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Territory map</h2>
        <span className="tnum text-sm text-muted-2">
          {accounts.length} account{accounts.length === 1 ? "" : "s"}
        </span>
      </div>

      {pending.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted">In progress</p>
            {waiting && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setGameOpen(true)}
              >
                Play while you wait
              </Button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pending.map((a) => (
              <AccountCard
                key={a.id}
                account={a}
                selected={selectedId === a.id}
                onSelect={() => onSelect(a.id)}
                onRerun={() => onRerun(a.id)}
              />
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {TIERS.map((meta) => (
          <div key={meta.tier} className="space-y-3 min-w-0">
            <div className="px-1">
              <p className="text-sm font-medium text-foreground">
                Tier {meta.tier}
              </p>
              <p className="text-xs text-muted-2 truncate">{meta.label}</p>
            </div>
            <div className="flex flex-col gap-3">
              {tiers[meta.tier].length === 0 ? (
                <div className="rounded-3xl border border-dashed border-border bg-surface/40 p-5 text-sm text-muted-2">
                  Empty
                </div>
              ) : (
                tiers[meta.tier].map((a) => {
                  const delay = delays[delayIndex % delays.length];
                  delayIndex += 1;
                  return (
                    <AccountCard
                      key={a.id}
                      account={a}
                      selected={selectedId === a.id}
                      onSelect={() => onSelect(a.id)}
                      onRerun={() => onRerun(a.id)}
                      delayClass={delay}
                    />
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>

      {outOfTerritory.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="px-1">
            <p className="text-sm font-medium text-muted">Out of territory</p>
            <p className="text-xs text-muted-2">
              HQ outside Europe. Excluded from tiering.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {outOfTerritory.map((a) => (
              <AccountCard
                key={a.id}
                account={a}
                onSelect={() => {}}
                interactive={false}
              />
            ))}
          </div>
        </div>
      )}

      <RunnerGame
        open={gameOpen}
        waiting={waiting}
        onClose={() => setGameOpen(false)}
      />
    </section>
  );
}
