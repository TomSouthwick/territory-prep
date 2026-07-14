export type Tier = 1 | 2 | 3;
export type IcpScore = 1 | 2 | 3 | 4 | 5;
export type AccountStatus =
  | "queued"
  | "researching"
  | "ready"
  | "thin"
  | "error"
  | "out_of_territory";

export type Contact = {
  name: string;
  title?: string;
  linkedinUrl?: string;
};

/** Full in-territory call brief (bullet / cue style). */
export type CallBrief = {
  hqCountryCode: string;
  hqCountry?: string;
  inTerritory: true;
  tier: Tier;
  icpScore: IcpScore;
  tierJustification: string;
  snapshot: string[];
  whyNow: string[];
  openingAngle: string[];
  discoveryQuestions: [string, string, string];
  objection: { likely: string; angle: string };
  evidenceNotes?: string;
};

/** Minimal brief when HQ is outside Europe. */
export type OutOfTerritoryBrief = {
  hqCountryCode: string;
  hqCountry?: string;
  inTerritory: false;
  snapshot: string[];
};

export type AccountBrief = CallBrief | OutOfTerritoryBrief;

export type Account = {
  id: string;
  companyName: string;
  domain?: string;
  contacts?: Contact[];
  status: AccountStatus;
  errorMessage?: string;
  hqCountryCode?: string;
  hqCountry?: string;
  inTerritory?: boolean;
  brief?: AccountBrief;
  notes?: string;
};

export type ResearchRequest = {
  companyName: string;
  domain?: string;
  contacts?: Contact[];
};

export type ResearchResponse = {
  status: "ready" | "thin" | "error" | "out_of_territory";
  brief?: AccountBrief;
  errorMessage?: string;
};

export function isFullBrief(brief: AccountBrief | undefined): brief is CallBrief {
  return !!brief && brief.inTerritory === true;
}
