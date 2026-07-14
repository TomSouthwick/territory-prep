import Papa from "papaparse";
import type { Contact } from "./types";

export class CsvParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CsvParseError";
  }
}

export type ParsedCompany = {
  companyName: string;
  domain?: string;
  contacts: Contact[];
};

type RawRow = Record<string, string>;

const MAX_COMPANIES = 15;

export function normalizeHeader(h: string): string {
  return h
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");
}

function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, "");
}

function pick(row: RawRow, keys: string[]): string | undefined {
  const map = new Map<string, string>();
  for (const [k, v] of Object.entries(row)) {
    map.set(normalizeHeader(k), (v ?? "").trim());
  }
  for (const key of keys) {
    const val = map.get(normalizeHeader(key));
    if (val) return val;
  }
  return undefined;
}

function companyFromRow(row: RawRow): {
  companyName?: string;
  domain?: string;
  contact?: Contact;
} {
  const companyName =
    pick(row, [
      "company",
      "company name",
      "companyname",
      "organization",
      "account",
      "account name",
    ]) ?? undefined;

  const domain = pick(row, [
    "company domain",
    "domain",
    "website",
    "company website",
    "url",
  ]);

  const first = pick(row, ["first name", "firstname", "first"]);
  const last = pick(row, ["last name", "lastname", "last"]);
  const fullName =
    pick(row, ["name", "full name", "fullname"]) ??
    ([first, last].filter(Boolean).join(" ") || undefined);

  const title = pick(row, ["title", "job title", "position", "headline"]);
  const linkedinUrl = pick(row, [
    "linkedin url",
    "linkedin",
    "profile url",
    "person linkedin url",
    "linkedin profile",
  ]);

  const contact: Contact | undefined = fullName
    ? {
        name: fullName,
        ...(title ? { title } : {}),
        ...(linkedinUrl ? { linkedinUrl } : {}),
      }
    : undefined;

  return { companyName, domain, contact };
}

function parseRows(rows: RawRow[]): ParsedCompany[] {
  const byCompany = new Map<string, ParsedCompany>();

  for (const row of rows) {
    const { companyName, domain, contact } = companyFromRow(row);
    if (!companyName) continue;

    const key = companyName.toLowerCase().trim();
    const existing = byCompany.get(key);
    if (existing) {
      if (domain && !existing.domain) existing.domain = domain;
      if (contact) existing.contacts.push(contact);
    } else {
      byCompany.set(key, {
        companyName,
        ...(domain ? { domain } : {}),
        contacts: contact ? [contact] : [],
      });
    }
  }

  const companies = Array.from(byCompany.values());
  if (companies.length === 0) {
    throw new CsvParseError(
      "No companies found. Expected a Company column (Sales Navigator export)."
    );
  }
  if (companies.length > MAX_COMPANIES) {
    throw new CsvParseError(
      `Too many companies (${companies.length}). Cap is ${MAX_COMPANIES} for reliable demos. Trim the CSV and try again.`
    );
  }
  return companies;
}

export function parseCsvText(text: string): ParsedCompany[] {
  const res = Papa.parse<RawRow>(stripBom(text), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });
  if (res.errors.length > 0 && (!res.data || res.data.length === 0)) {
    throw new CsvParseError(res.errors[0]?.message ?? "Failed to parse CSV");
  }
  return parseRows(res.data ?? []);
}

export function parseCsvFile(file: File): Promise<ParsedCompany[]> {
  return new Promise((resolve, reject) => {
    Papa.parse<RawRow>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: (res) => {
        try {
          if (res.errors.length > 0 && (!res.data || res.data.length === 0)) {
            reject(
              new CsvParseError(res.errors[0]?.message ?? "Failed to parse CSV")
            );
            return;
          }
          resolve(parseRows(res.data ?? []));
        } catch (e) {
          reject(e);
        }
      },
      error: (err) => reject(new CsvParseError(err.message)),
    });
  });
}
