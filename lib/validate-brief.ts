import {
  isEuropeanHq,
  normalizeCountryCode,
} from "./territory";
import type {
  CallBrief,
  IcpScore,
  OutOfTerritoryBrief,
  Tier,
} from "./types";

function isTier(v: unknown): v is Tier {
  return v === 1 || v === 2 || v === 3;
}

function isScore(v: unknown): v is IcpScore {
  return v === 1 || v === 2 || v === 3 || v === 4 || v === 5;
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" && v.trim()
    ? stripEmDashes(v.trim())
    : fallback;
}

/** Replace em/en dashes so model output cannot leak them into the UI. */
export function stripEmDashes(text: string): string {
  return text
    .replace(/\u2014/g, ",") // em dash
    .replace(/\u2013/g, "-") // en dash
    .replace(/\u2012/g, "-") // figure dash
    .replace(/\u2015/g, ",") // horizontal bar
    .replace(/,\s*,/g, ",")
    .replace(/\s+,/g, ",")
    .replace(/,\s+/g, ", ")
    .trim();
}

function asStringArray(v: unknown, fallback: string[]): string[] {
  if (Array.isArray(v)) {
    const items = v
      .map((x) =>
        typeof x === "string" && x.trim() ? stripEmDashes(x.trim()) : ""
      )
      .filter(Boolean);
    return items.length > 0 ? items : fallback.map(stripEmDashes);
  }
  if (typeof v === "string" && v.trim()) return [stripEmDashes(v.trim())];
  return fallback.map(stripEmDashes);
}

function trimWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  return words.slice(0, maxWords).join(" ");
}

function parseCountryCode(obj: Record<string, unknown>): string {
  const raw = str(obj.hqCountryCode) || str(obj.hq_country_code);
  if (raw.length === 2) return normalizeCountryCode(raw);
  return "";
}

/** Extract first JSON object from model text (fence-tolerant). */
export function extractJsonObject(text: string): unknown | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? text.trim();

  try {
    return JSON.parse(candidate);
  } catch {
    /* fall through */
  }

  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(candidate.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  return null;
}

export type ValidatedBrief = {
  brief: CallBrief;
  thin: boolean;
};

export function validateOutOfTerritory(raw: unknown): OutOfTerritoryBrief {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const hqCountryCode = parseCountryCode(obj) || "XX";
  const hqCountry = str(obj.hqCountry) || undefined;
  const snapshot = asStringArray(obj.snapshot, [
    "HQ outside Europe; excluded from this territory.",
  ]);

  return {
    hqCountryCode: normalizeCountryCode(hqCountryCode),
    ...(hqCountry ? { hqCountry } : {}),
    inTerritory: false,
    snapshot: snapshot.slice(0, 1),
  };
}

/**
 * Validate a full in-territory CallBrief. Always returns a usable brief.
 */
export function validateBrief(raw: unknown): ValidatedBrief {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const hqCountryCode = parseCountryCode(obj) || "XX";
  const hqCountry = str(obj.hqCountry) || undefined;

  const questionsRaw = Array.isArray(obj.discoveryQuestions)
    ? obj.discoveryQuestions
    : [];
  const q1 = str(questionsRaw[0], "How do you evaluate voice agent quality today?");
  const q2 = str(
    questionsRaw[1],
    "Where does QA break between staging and production?"
  );
  const q3 = str(
    questionsRaw[2],
    "Who owns voice reliability on a failed live call?"
  );

  const objectionRaw =
    obj.objection && typeof obj.objection === "object"
      ? (obj.objection as Record<string, unknown>)
      : {};

  const tier: Tier = isTier(obj.tier) ? obj.tier : 3;
  const icpScore: IcpScore = isScore(obj.icpScore) ? obj.icpScore : 2;

  const tierJustification = str(
    obj.tierJustification,
    "Limited public signal; exploratory until more evidence appears."
  );

  const snapshot = asStringArray(obj.snapshot, [
    "Thin public signal on this company.",
    "Verify before the call.",
  ]).slice(0, 3);

  const whyNow = asStringArray(obj.whyNow, [
    "Light touch until voice AI signal is clearer.",
  ]).slice(0, 2);

  const openingAngle = asStringArray(
    obj.openingAngle ?? obj.opener,
    ["Production voice QA angle if they run agents."]
  ).slice(0, 2);

  const evidenceNotes = str(obj.evidenceNotes) || undefined;

  const angle = trimWords(
    str(
      objectionRaw.angle,
      "Ask how they catch live-call regressions today."
    ),
    12
  );

  const brief: CallBrief = {
    hqCountryCode: normalizeCountryCode(hqCountryCode),
    ...(hqCountry ? { hqCountry } : {}),
    inTerritory: true,
    tier,
    icpScore,
    tierJustification,
    snapshot,
    whyNow,
    openingAngle,
    discoveryQuestions: [q1, q2, q3],
    objection: {
      likely: str(
        objectionRaw.likely,
        "We already have monitoring / QA covered internally."
      ),
      angle,
    },
    ...(evidenceNotes ? { evidenceNotes } : {}),
  };

  const thinSignals = [
    !obj.tier,
    !obj.icpScore,
    !str(obj.tierJustification),
    snapshot.length === 0,
    whyNow.length === 0,
    evidenceNotes?.toLowerCase().includes("limited") ||
      evidenceNotes?.toLowerCase().includes("thin") ||
      evidenceNotes?.toLowerCase().includes("no public"),
    snapshot.some(
      (s) =>
        s.toLowerCase().includes("thin") ||
        s.toLowerCase().includes("limited public")
    ),
  ];

  const thin = thinSignals.filter(Boolean).length >= 2;

  return { brief, thin };
}

/** Parse model JSON into ready/thin or out_of_territory. */
export function classifyResearchPayload(raw: unknown): {
  kind: "in_territory" | "out_of_territory";
  brief: CallBrief | OutOfTerritoryBrief;
  thin?: boolean;
} {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const code = parseCountryCode(obj);
  const explicitOot =
    obj.inTerritory === false ||
    (!!code && !isEuropeanHq(code)) ||
    (obj.inTerritory !== true &&
      !isTier(obj.tier) &&
      !!code &&
      !isEuropeanHq(code));

  if (!code) {
    // Missing code: try full brief path with unknown, then force OOT if not EU
    const { brief, thin } = validateBrief(raw);
    if (!isEuropeanHq(brief.hqCountryCode)) {
      return {
        kind: "out_of_territory",
        brief: validateOutOfTerritory({
          ...obj,
          hqCountryCode: brief.hqCountryCode || "XX",
          hqCountry: brief.hqCountry,
          snapshot: brief.snapshot.slice(0, 1),
        }),
      };
    }
    return { kind: "in_territory", brief, thin };
  }

  if (explicitOot || !isEuropeanHq(code)) {
    return {
      kind: "out_of_territory",
      brief: validateOutOfTerritory(raw),
    };
  }

  const { brief, thin } = validateBrief(raw);
  return { kind: "in_territory", brief, thin };
}

export function thinFallbackBrief(companyName: string): CallBrief {
  return validateBrief({
    hqCountryCode: "XX",
    inTerritory: true,
    tier: 3,
    icpScore: 1,
    tierJustification: `Limited public signal on ${companyName}; exploratory until more evidence appears.`,
    snapshot: [
      `Thin public evidence on ${companyName}.`,
      "Re-run after confirming name or domain.",
    ],
    whyNow: ["Park unless you have a warm intro or internal signal."],
    openingAngle: ["Confirm whether voice AI is on their roadmap at all."],
    discoveryQuestions: [
      "Running any voice or conversational AI in production?",
      "How do you catch failures before customers do?",
      "Who would own voice quality if you scaled that channel?",
    ],
    objection: {
      likely: "Not a priority right now.",
      angle: "Ask what would make voice QA a priority.",
    },
    evidenceNotes: "Limited public signal",
  }).brief;
}
