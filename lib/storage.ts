import type { Account } from "./types";
import { stripEmDashes } from "./validate-brief";

const KEY = "territory-prep-accounts";
const DISCOVERED_KEY = "territory-prep-discovered";
const SCHEMA_KEY = "territory-prep-schema";
const SCHEMA_VERSION = "2";

/** Wipe stale accounts when schema version mismatches. No field migration. */
export function ensureStorageSchema(): void {
  if (typeof window === "undefined") return;
  try {
    const version = localStorage.getItem(SCHEMA_KEY);
    if (version !== SCHEMA_VERSION) {
      localStorage.removeItem(KEY);
      localStorage.removeItem(DISCOVERED_KEY);
      localStorage.setItem(SCHEMA_KEY, SCHEMA_VERSION);
    }
  } catch {
    /* ignore */
  }
}

function sanitizeValue(value: unknown): unknown {
  if (typeof value === "string") return stripEmDashes(value);
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeValue(v);
    }
    return out;
  }
  return value;
}

function sanitizeAccounts(accounts: Account[]): Account[] {
  return accounts.map((a) => sanitizeValue(a) as Account);
}

export function loadAccounts(): Account[] {
  if (typeof window === "undefined") return [];
  try {
    ensureStorageSchema();
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return sanitizeAccounts(parsed as Account[]);
  } catch {
    return [];
  }
}

export function saveAccounts(accounts: Account[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SCHEMA_KEY, SCHEMA_VERSION);
    localStorage.setItem(KEY, JSON.stringify(accounts));
  } catch {
    /* quota / private mode */
  }
}

export function clearAccounts(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function loadDiscovered(): string[] {
  if (typeof window === "undefined") return [];
  try {
    ensureStorageSchema();
    const raw = localStorage.getItem(DISCOVERED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

export function appendDiscovered(names: string[]): void {
  if (typeof window === "undefined") return;
  try {
    const existing = loadDiscovered();
    const set = new Set(existing.map((n) => n.toLowerCase().trim()));
    const next = [...existing];
    for (const name of names) {
      const key = name.toLowerCase().trim();
      if (!key || set.has(key)) continue;
      set.add(key);
      next.push(name.trim());
    }
    localStorage.setItem(DISCOVERED_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function clearDiscovered(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(DISCOVERED_KEY);
  } catch {
    /* ignore */
  }
}
