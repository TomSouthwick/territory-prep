"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { hqDisplayLabel } from "@/lib/territory";
import { tierMeta } from "@/lib/tiers";
import { isFullBrief, type Account } from "@/lib/types";

type Props = {
  account: Account | null;
  onClose: () => void;
  onRerun: (id: string) => void;
  onNotesChange: (id: string, notes: string) => void;
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2.5">
      <h3 className="text-[15px] font-semibold tracking-tight text-foreground">
        {title}
      </h3>
      <div className="text-sm text-muted leading-relaxed">{children}</div>
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc pl-4 space-y-1.5 text-foreground/90">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function DetailCard({
  account,
  onClose,
  onRerun,
  onNotesChange,
}: Props) {
  const open = !!account && (account.status === "ready" || account.status === "thin");
  const brief = account && isFullBrief(account.brief) ? account.brief : null;

  React.useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6",
        open ? "pointer-events-auto" : "pointer-events-none"
      )}
      aria-hidden={!open}
    >
      <div
        className={cn(
          "absolute inset-0 bg-black/55 transition-opacity duration-200",
          open ? "opacity-100" : "opacity-0"
        )}
        style={{ transitionTimingFunction: "var(--ease-out)" }}
        onClick={onClose}
        aria-hidden
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Call brief"
        className={cn(
          "relative z-10 flex w-full max-w-[38.5rem] max-h-[min(90vh,840px)] flex-col",
          "rounded-3xl border border-border bg-surface shadow-2xl shadow-black/40",
          "origin-center transition-[opacity,transform] duration-200",
          open
            ? "opacity-100 scale-100 translate-y-0"
            : "opacity-0 scale-[0.96] translate-y-2"
        )}
        style={{ transitionTimingFunction: "var(--ease-out)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {account && brief && (
          <>
            <header className="flex items-start justify-between gap-3 px-6 pt-6 pb-4 shrink-0">
              <div className="min-w-0 space-y-1">
                <p className="text-xs text-muted-2">Call brief</p>
                <h2 className="text-xl font-semibold tracking-tight truncate text-foreground">
                  {account.companyName}
                </h2>
                <p className="text-sm text-muted truncate">
                  {[
                    account.domain,
                    `HQ: ${hqDisplayLabel(brief.hqCountryCode, brief.hqCountry)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-8 w-8 rounded-full flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-2 cursor-pointer active:scale-[0.97] transition-transform shrink-0"
                aria-label="Close"
              >
                ✕
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-6 py-2 space-y-7">
              {account.status === "error" && (
                <div className="rounded-2xl border border-bad/30 bg-bad/5 p-4 text-sm text-bad">
                  {account.errorMessage ?? "Research failed"}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={
                    brief.tier === 1
                      ? "badge shrink-0 bg-good/15 text-good"
                      : brief.tier === 2
                        ? "badge shrink-0 bg-accent-dim text-accent"
                        : "badge shrink-0 bg-surface-2 text-muted"
                  }
                >
                  Tier {brief.tier} · {tierMeta(brief.tier).label}
                </span>
                <span className="tnum text-2xl font-semibold text-foreground">
                  {brief.icpScore}
                  <span className="text-sm text-muted-2 font-normal">/5</span>
                </span>
                {account.status === "thin" && (
                  <span className="badge bg-warn/15 text-warn">
                    Limited signal
                  </span>
                )}
              </div>

              <Section title="Why this tier">
                <p>{brief.tierJustification}</p>
              </Section>

              <hr className="rule" />

              <Section title="Company snapshot">
                <BulletList items={brief.snapshot} />
              </Section>

              <Section title="Why now">
                <BulletList items={brief.whyNow} />
              </Section>

              <Section title="Opening angle">
                <BulletList items={brief.openingAngle} />
              </Section>

              <Section title="Discovery questions">
                <ol className="list-decimal pl-4 space-y-2.5">
                  {brief.discoveryQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ol>
              </Section>

              <Section title="Likely objection">
                <p>{brief.objection.likely}</p>
                <p className="mt-3 text-foreground">
                  <span className="text-muted-2 font-medium">Angle · </span>
                  {brief.objection.angle}
                </p>
              </Section>

              {account.contacts && account.contacts.length > 0 && (
                <Section title="Contacts">
                  <ul className="space-y-2">
                    {account.contacts.map((c, i) => (
                      <li key={i}>
                        <span className="text-foreground">{c.name}</span>
                        {c.title ? `, ${c.title}` : ""}
                        {c.linkedinUrl && (
                          <>
                            {" · "}
                            <a
                              href={c.linkedinUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-accent hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              LinkedIn
                            </a>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              <Section title="Notes">
                <textarea
                  value={account.notes ?? ""}
                  onChange={(e) => onNotesChange(account.id, e.target.value)}
                  rows={4}
                  placeholder="Call notes, follow-ups, next steps…"
                  className="w-full rounded-2xl border border-border bg-surface-2 px-4 py-3 text-sm text-foreground placeholder:text-muted-2 outline-none focus:ring-2 focus:ring-accent/40 focus:border-transparent transition-shadow resize-y min-h-[6rem]"
                />
              </Section>
            </div>

            <footer className="px-6 pt-4 pb-6 flex gap-2 shrink-0">
              <Button
                variant="secondary"
                size="md"
                className="flex-1"
                onClick={() => onRerun(account.id)}
                disabled={
                  account.status === "queued" || account.status === "researching"
                }
              >
                Re-run research
              </Button>
              <Button variant="ghost" size="md" onClick={onClose}>
                Close
              </Button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
