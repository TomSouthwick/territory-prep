/** ISO 3166-1 alpha-2 codes for EU + UK + NO + CH + IS. Logic uses codes only. */
export const EUROPEAN_HQ_CODES = new Set([
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
  "GB",
  "NO",
  "CH",
  "IS",
]);

const CODE_LABELS: Record<string, string> = {
  AT: "Austria",
  BE: "Belgium",
  BG: "Bulgaria",
  HR: "Croatia",
  CY: "Cyprus",
  CZ: "Czechia",
  DK: "Denmark",
  EE: "Estonia",
  FI: "Finland",
  FR: "France",
  DE: "Germany",
  GR: "Greece",
  HU: "Hungary",
  IE: "Ireland",
  IT: "Italy",
  LV: "Latvia",
  LT: "Lithuania",
  LU: "Luxembourg",
  MT: "Malta",
  NL: "Netherlands",
  PL: "Poland",
  PT: "Portugal",
  RO: "Romania",
  SK: "Slovakia",
  SI: "Slovenia",
  ES: "Spain",
  SE: "Sweden",
  GB: "United Kingdom",
  NO: "Norway",
  CH: "Switzerland",
  IS: "Iceland",
  US: "United States",
  CA: "Canada",
  AU: "Australia",
  IN: "India",
  IL: "Israel",
  SG: "Singapore",
  JP: "Japan",
};

export function normalizeCountryCode(code: string): string {
  return code.trim().toUpperCase();
}

/** Match against ISO alpha-2 only. Never use free-text country names for logic. */
export function isEuropeanHq(code: string): boolean {
  if (!code) return false;
  return EUROPEAN_HQ_CODES.has(normalizeCountryCode(code));
}

export function hqDisplayLabel(
  code?: string,
  humanLabel?: string
): string {
  if (humanLabel?.trim()) return humanLabel.trim();
  if (!code) return "Unknown";
  const normalized = normalizeCountryCode(code);
  return CODE_LABELS[normalized] ?? normalized;
}
