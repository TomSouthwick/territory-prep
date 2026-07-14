import type { Tier } from "./types";

export type TierMeta = {
  tier: Tier;
  label: string;
  shortLabel: string;
  description: string;
  signals: string;
};

export const TIERS: TierMeta[] = [
  {
    tier: 1,
    label: "Production-Critical",
    shortLabel: "Tier 1",
    description:
      "Voice agents live at real volume where failure has hard consequences: regulatory/compliance exposure, safety-critical outcomes, or brand/revenue-critical operations. Applies to end-user enterprises and to voice AI vendors whose customers sit in those verticals.",
    signals:
      "HIPAA/PCI/DORA/GDPR-heavy positioning; healthcare, banking, insurance, financial services; production voice at scale; vendor customer base in high-stakes verticals.",
  },
  {
    tier: 2,
    label: "Scaling Voice-Native",
    shortLabel: "Tier 2",
    description:
      "Core product is voice or conversational AI, still earlier-stage in production maturity or serving lower-stakes verticals, without Tier 1 compliance or safety load.",
    signals:
      "Voice-native product; earlier production maturity; lower-stakes verticals; funding and hiring for conversational/voice AI without heavy regulated customer exposure.",
  },
  {
    tier: 3,
    label: "Early / Exploratory",
    shortLabel: "Tier 3",
    description:
      "Voice AI as a feature, not the core product: small team, prototype stage, lower urgency.",
    signals: "Feature mentions, prototypes, small teams, early exploration.",
  },
];

export function tierMeta(tier: Tier): TierMeta {
  return TIERS.find((t) => t.tier === tier) ?? TIERS[2];
}

/** Shared copy for the Claude system prompt; must match UI legend. */
export const TIER_PROMPT_BLOCK = `Classify each company into exactly one tier for Hamming AI (voice agent QA & monitoring; competitors: Cyara, Cekura, Galileo):

Tier 1 - Production-Critical: Voice agents live in production at real volume where failure has hard consequences: regulatory/compliance exposure (healthcare, banking/insurance, financial services; look for HIPAA/PCI/DORA/GDPR-heavy positioning), safety-critical outcomes, or high-volume revenue/brand-critical operations. Applies whether the company is the end-user enterprise OR a voice AI vendor/platform whose own customer base sits in these verticals.

Tier 2 - Scaling Voice-Native: Core product is voice/conversational AI, still earlier-stage in production maturity or serving lower-stakes verticals, without Tier 1's compliance or safety load.

Tier 3 - Early/Exploratory: Voice AI as a feature not the core product, small team, prototype stage. Lower urgency.

CRITICAL: Before defaulting a "platform" or "vendor" to Tier 2, check BOTH (1) whether they run voice agents in production at real volume AND (2) whether their own customer base carries regulatory/high-stakes exposure. A voice AI vendor whose customers are in insurance, banking, healthcare, or similarly high-stakes verticals is Tier 1, not Tier 2.`;
