"use client";

import * as React from "react";
import Image from "next/image";
import { AddAccount } from "@/components/add-account";
import { DetailCard } from "@/components/detail-card";
import { TerritoryMap } from "@/components/territory-map";
import { TierLegend } from "@/components/tier-legend";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import type { ParsedCompany } from "@/lib/csv";
import {
  appendDiscovered,
  clearAccounts,
  clearDiscovered,
  loadAccounts,
  loadDiscovered,
  saveAccounts,
} from "@/lib/storage";
import type { Account, ResearchResponse } from "@/lib/types";
import sampleAccounts from "@/data/sample-accounts.json";

function newId(): string {
  return `acc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeCompanyKey(name: string): string {
  return name.toLowerCase().trim();
}

// Tier-1 API rate limits, raise once account tier increases.
const QUEUE_CONCURRENCY = 1;
const RATE_LIMIT_BACKOFF_MS = 1500;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function researchAccountOnce(
  account: Account
): Promise<{ httpStatus: number; data: ResearchResponse }> {
  const res = await fetch("/api/research", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      companyName: account.companyName,
      domain: account.domain,
      contacts: account.contacts,
    }),
  });
  const data = (await res.json()) as ResearchResponse;
  return { httpStatus: res.status, data };
}

/** One retry on HTTP 429, then error with re-run. */
async function researchAccount(account: Account): Promise<ResearchResponse> {
  const first = await researchAccountOnce(account);
  if (first.httpStatus !== 429) return first.data;

  await sleep(RATE_LIMIT_BACKOFF_MS);
  const second = await researchAccountOnce(account);
  if (second.httpStatus === 429) {
    return {
      status: "error",
      errorMessage: "Rate limited. Try Re-run.",
    };
  }
  return second.data;
}

export default function HomePage() {
  const [accounts, setAccounts] = React.useState<Account[]>([]);
  const [hydrated, setHydrated] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [discovering, setDiscovering] = React.useState(false);
  const [discoverInfo, setDiscoverInfo] = React.useState<string | null>(null);
  const accountsRef = React.useRef(accounts);
  const workerRunning = React.useRef(false);

  React.useEffect(() => {
    accountsRef.current = accounts;
  }, [accounts]);

  React.useEffect(() => {
    setAccounts(loadAccounts());
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    saveAccounts(accounts);
  }, [accounts, hydrated]);

  const applyResearchResult = React.useCallback(
    (id: string, result: ResearchResponse) => {
      const status: Account["status"] =
        result.status === "ready"
          ? "ready"
          : result.status === "thin"
            ? "thin"
            : result.status === "out_of_territory"
              ? "out_of_territory"
              : "error";

      accountsRef.current = accountsRef.current.map((a) =>
        a.id === id
          ? {
              ...a,
              status,
              // Errors must not keep a prior tiered brief (timeouts used to look like Tier 3).
              brief: status === "error" ? undefined : (result.brief ?? a.brief),
              hqCountryCode:
                result.brief?.hqCountryCode ?? a.hqCountryCode,
              hqCountry: result.brief?.hqCountry ?? a.hqCountry,
              inTerritory: result.brief?.inTerritory ?? a.inTerritory,
              errorMessage: result.errorMessage,
            }
          : a
      );
      setAccounts(accountsRef.current);
    },
    []
  );

  const runWorker = React.useCallback(async () => {
    if (workerRunning.current) return;
    workerRunning.current = true;
    try {
      for (;;) {
        const batch = accountsRef.current
          .filter((a) => a.status === "queued")
          .slice(0, QUEUE_CONCURRENCY);
        if (batch.length === 0) break;

        const batchIds = new Set(batch.map((a) => a.id));
        accountsRef.current = accountsRef.current.map((a) =>
          batchIds.has(a.id) ? { ...a, status: "researching" as const } : a
        );
        setAccounts(accountsRef.current);

        await Promise.all(
          batch.map(async (queued) => {
            try {
              const started = performance.now();
              const result = await researchAccount(queued);
              console.info(
                `[research] ${queued.companyName} ${Math.round(performance.now() - started)}ms → ${result.status}`
              );
              applyResearchResult(queued.id, result);
            } catch (err) {
              applyResearchResult(queued.id, {
                status: "error",
                errorMessage:
                  err instanceof Error
                    ? err.message
                    : "Network error during research",
              });
            }
          })
        );
      }
    } finally {
      workerRunning.current = false;
      if (accountsRef.current.some((a) => a.status === "queued")) {
        queueMicrotask(() => {
          void runWorker();
        });
      }
    }
  }, [applyResearchResult]);

  React.useEffect(() => {
    if (accounts.some((a) => a.status === "queued")) {
      void runWorker();
    }
  }, [accounts, runWorker]);

  function enqueue(
    companies: {
      companyName: string;
      domain?: string;
      contacts?: Account["contacts"];
    }[]
  ) {
    setAccounts((prev) => {
      const existing = new Map(
        prev.map((a) => [normalizeCompanyKey(a.companyName), a])
      );
      const next = [...prev];
      for (const c of companies) {
        const key = normalizeCompanyKey(c.companyName);
        const found = existing.get(key);
        if (found) {
          const idx = next.findIndex((a) => a.id === found.id);
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              domain: c.domain ?? next[idx].domain,
              contacts: c.contacts?.length
                ? [...(next[idx].contacts ?? []), ...c.contacts]
                : next[idx].contacts,
              status: "queued",
              errorMessage: undefined,
            };
          }
        } else {
          const account: Account = {
            id: newId(),
            companyName: c.companyName,
            domain: c.domain,
            contacts: c.contacts,
            status: "queued",
          };
          next.push(account);
          existing.set(key, account);
        }
      }
      return next;
    });
  }

  function handleAdd(companyName: string, domain?: string) {
    enqueue([{ companyName, domain }]);
  }

  function handleImport(companies: ParsedCompany[]) {
    enqueue(
      companies.map((c) => ({
        companyName: c.companyName,
        domain: c.domain,
        contacts: c.contacts,
      }))
    );
  }

  function handleLoadSample() {
    setDiscoverInfo(null);
    const samples = sampleAccounts as Account[];
    setAccounts((prev) => {
      if (prev.length === 0) return samples.map((s) => ({ ...s }));
      const byId = new Map(prev.map((a) => [a.id, a]));
      const byName = new Map(
        prev.map((a) => [normalizeCompanyKey(a.companyName), a])
      );
      const next = [...prev];
      for (const s of samples) {
        if (byId.has(s.id) || byName.has(normalizeCompanyKey(s.companyName))) {
          continue;
        }
        next.push({ ...s });
      }
      return next;
    });
  }

  async function handleDiscover() {
    setDiscoverInfo(null);
    setDiscovering(true);
    try {
      const excludeNames = [
        ...accountsRef.current.map((a) => a.companyName),
        ...loadDiscovered(),
      ];
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ excludeNames }),
      });
      const data = (await res.json()) as {
        candidates?: { companyName: string; domain?: string }[];
        message?: string;
      };
      const candidates = data.candidates ?? [];
      if (candidates.length === 0) {
        setDiscoverInfo(data.message ?? "No new candidates found.");
        return;
      }
      appendDiscovered(candidates.map((c) => c.companyName));
      // Enqueue immediately so researching cards appear before each API call finishes.
      enqueue(
        candidates.map((c) => ({
          companyName: c.companyName,
          domain: c.domain,
        }))
      );
      setDiscoverInfo(
        `Queued ${candidates.length} compan${candidates.length === 1 ? "y" : "ies"} for research.`
      );
    } finally {
      setDiscovering(false);
    }
  }

  function handleRerun(id: string) {
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: "queued" as const,
              errorMessage: undefined,
              brief: undefined,
            }
          : a
      )
    );
  }

  function handleNotesChange(id: string, notes: string) {
    setAccounts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, notes } : a))
    );
  }

  function handleClear() {
    clearAccounts();
    clearDiscovered();
    setAccounts([]);
    setSelectedId(null);
    setDiscoverInfo(null);
  }

  const selected =
    accounts.find(
      (a) =>
        a.id === selectedId &&
        (a.status === "ready" || a.status === "thin")
    ) ?? null;
  const busy = accounts.some(
    (a) => a.status === "queued" || a.status === "researching"
  );

  return (
    <div className="flex-1 flex flex-col page-glow">
      <header>
        <div className="relative mx-auto max-w-5xl px-5 pt-14 pb-2">
          <Image
            src="/brand-mark.png"
            alt=""
            width={60}
            height={60}
            className="absolute left-5 top-14 size-[60px]"
            aria-hidden
          />
          <div className="absolute right-5 top-14 flex h-[60px] items-center">
            <ThemeToggle />
          </div>
          <div className="mx-auto max-w-lg space-y-2 px-12 text-center animate-fade-up">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-foreground text-balance">
              Territory Prep
            </h1>
            <p className="text-sm sm:text-[15px] text-muted mx-auto max-w-md leading-relaxed">
              Research accounts, tier by voice-AI ICP, open a call brief.
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-5 pt-10 pb-20 space-y-12">
        <TierLegend />
        <AddAccount
          onAdd={handleAdd}
          onImport={handleImport}
          onLoadSample={handleLoadSample}
          onDiscover={handleDiscover}
          onClear={handleClear}
          canClear={accounts.length > 0}
          busy={busy}
          discovering={discovering}
          infoMessage={discoverInfo}
        />

        {!hydrated ? (
          <p className="text-sm text-muted">Loading session…</p>
        ) : accounts.length === 0 ? (
          <div className="rounded-3xl border border-border bg-surface px-8 py-14 text-center space-y-5 animate-fade-up">
            <div className="space-y-2">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Start with a sample territory
              </h2>
              <p className="text-sm text-muted max-w-sm mx-auto leading-relaxed">
                Pre-baked European briefs, no API key needed. Or research /
                Discover live companies once your Anthropic key is set.
              </p>
            </div>
            <Button type="button" size="lg" onClick={handleLoadSample}>
              Load sample
            </Button>
          </div>
        ) : (
          <TerritoryMap
            accounts={accounts}
            selectedId={selectedId}
            onSelect={(id) => {
              const a = accounts.find((x) => x.id === id);
              if (a?.status === "ready" || a?.status === "thin") {
                setSelectedId(id);
              }
            }}
            onRerun={handleRerun}
          />
        )}
      </main>

      <DetailCard
        account={selected}
        onClose={() => setSelectedId(null)}
        onRerun={handleRerun}
        onNotesChange={handleNotesChange}
      />
    </div>
  );
}
