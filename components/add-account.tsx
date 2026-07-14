"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { CsvParseError, parseCsvFile, parseCsvText } from "@/lib/csv";
import type { ParsedCompany } from "@/lib/csv";

type Props = {
  onAdd: (companyName: string, domain?: string) => void;
  onImport: (companies: ParsedCompany[]) => void;
  onLoadSample: () => void;
  onDiscover: () => Promise<void>;
  onClear: () => void;
  canClear?: boolean;
  busy?: boolean;
  discovering?: boolean;
  infoMessage?: string | null;
};

export function AddAccount({
  onAdd,
  onImport,
  onLoadSample,
  onDiscover,
  onClear,
  canClear,
  busy,
  discovering,
  infoMessage,
}: Props) {
  const [name, setName] = React.useState("");
  const [domain, setDomain] = React.useState("");
  const [csvText, setCsvText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [showCsv, setShowCsv] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const n = name.trim();
    if (!n) {
      setError("Enter a company name.");
      return;
    }
    onAdd(n, domain.trim() || undefined);
    setName("");
    setDomain("");
  }

  function handleCsvPaste() {
    setError(null);
    try {
      const companies = parseCsvText(csvText);
      onImport(companies);
      setCsvText("");
      setShowCsv(false);
    } catch (err) {
      setError(err instanceof CsvParseError ? err.message : "CSV parse failed");
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const companies = await parseCsvFile(file);
      onImport(companies);
    } catch (err) {
      setError(err instanceof CsvParseError ? err.message : "CSV parse failed");
    }
  }

  async function handleDiscover() {
    setError(null);
    try {
      await onDiscover();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Discover failed");
    }
  }

  const locked = busy || discovering;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-lg font-semibold tracking-tight">Add accounts</h2>
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex gap-2 flex-wrap justify-end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="bg-accent-dim text-accent border-accent/30 hover:border-accent/50 hover:bg-accent-dim"
              onClick={() => void handleDiscover()}
              disabled={locked}
            >
              {discovering ? "Discovering…" : "Discover"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onLoadSample}
              disabled={locked}
            >
              Load sample
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="bg-accent-dim text-accent border-accent/30 hover:border-accent/50 hover:bg-accent-dim"
              onClick={() => setShowCsv((v) => !v)}
            >
              {showCsv ? "Hide CSV" : "CSV"}
            </Button>
            {canClear && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="text-muted border-border hover:text-warn hover:border-warn/40"
                onClick={onClear}
                disabled={discovering}
              >
                Clear
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-2 max-w-xs text-right leading-snug">
            Discover + research takes a moment (serial).
          </p>
        </div>
      </div>

      <form
        onSubmit={submit}
        className="rounded-3xl border border-border bg-surface p-4 sm:p-5 flex flex-col sm:flex-row gap-3 sm:items-end"
      >
        <label className="flex-1 space-y-1.5 min-w-0">
          <span className="text-xs text-muted-2">Company</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Parloa"
            className="w-full h-11 rounded-2xl border border-border bg-surface-2 px-4 text-sm text-foreground placeholder:text-muted-2 outline-none focus:ring-2 focus:ring-accent/40 focus:border-transparent transition-shadow"
            disabled={locked}
          />
        </label>
        <label className="sm:w-44 space-y-1.5 min-w-0">
          <span className="text-xs text-muted-2">Domain</span>
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="optional"
            className="w-full h-11 rounded-2xl border border-border bg-surface-2 px-4 text-sm text-foreground placeholder:text-muted-2 outline-none focus:ring-2 focus:ring-accent/40 focus:border-transparent transition-shadow"
            disabled={locked}
          />
        </label>
        <Button type="submit" size="md" disabled={locked || !name.trim()}>
          Research
        </Button>
      </form>

      {showCsv && (
        <div className="rounded-3xl border border-border bg-surface p-5 space-y-3 animate-fade-up">
          <p className="text-sm text-muted">
            Paste or upload a Sales Navigator export. Max 15 companies.
          </p>
          <textarea
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            rows={4}
            placeholder={
              "Company,First Name,Last Name,Title,LinkedIn URL\nAcme Inc,Jane,Doe,VP Eng,https://linkedin.com/in/..."
            }
            className="w-full rounded-2xl border border-border bg-surface-2 px-4 py-3 text-xs font-mono text-foreground placeholder:text-muted-2 outline-none focus:ring-2 focus:ring-accent/40"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleCsvPaste}
              disabled={!csvText.trim() || locked}
            >
              Import paste
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => fileRef.current?.click()}
              disabled={locked}
            >
              Upload CSV
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <p className="text-sm text-bad" role="alert">
          {error}
        </p>
      )}
      {infoMessage && !error && (
        <p className="text-sm text-muted" role="status">
          {infoMessage}
        </p>
      )}
    </section>
  );
}
