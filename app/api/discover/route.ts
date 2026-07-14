import type Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { createAnthropicClient } from "@/lib/anthropic";
import { isEuropeanHq, normalizeCountryCode } from "@/lib/territory";
import { TIER_PROMPT_BLOCK } from "@/lib/tiers";
import { extractJsonObject } from "@/lib/validate-brief";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = "claude-sonnet-5";
const TIMEOUT_MS = 40_000;

const SYSTEM = `You propose European companies for Hamming AI territory prep (voice agent QA & monitoring).

${TIER_PROMPT_BLOCK}

ROLE: Propose plausible candidates only. Do not attempt to fully verify HQ country or tier fit. Downstream research will confirm HQ and ICP and will route anything wrong to out_of_territory.

HARD RULES:
- Propose 3-4 REAL, named companies that plausibly have global/primary HQ in Europe (EU + UK + Norway + Switzerland + Iceland).
- Only propose currently operating, independent companies. Exclude anything acquired, merged, or shut down.
- Candidates should plausibly fit Tier 1 or Tier 2 (not Tier 3): production-critical or scaling voice-native companies (platforms, vendors, or enterprises running voice agents).
- Include a best-guess domain when you know it; omit domain when unknown.
- Include best-guess hqCountryCode as ISO 3166-1 alpha-2 (e.g. "DE", "GB", "FR") for each candidate.
- Do NOT include any company whose name appears in the exclusion list (case-insensitive).
- Prefer known real companies over exhaustive web verification. Light web search is optional if it helps you recall names quickly.
- Return ONLY JSON:
{
  "candidates": [
    { "companyName": "Example GmbH", "domain": "example.com", "hqCountryCode": "DE" }
  ]
}
- If you cannot propose enough new companies, return fewer or an empty candidates array.
- Never invent fake companies.`;

type Body = {
  excludeNames?: string[];
};

type Candidate = {
  companyName: string;
  domain?: string;
  hqCountryCode?: string;
};

function textFromResponse(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

function normalizeName(name: string): string {
  return name.toLowerCase().trim();
}

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        candidates: [],
        message:
          "ANTHROPIC_API_KEY is not set. Add it to .env.local to use Discover.",
      },
      { status: 503 }
    );
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json(
      { candidates: [], message: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const exclude = (body.excludeNames ?? [])
    .map((n) => n.trim())
    .filter(Boolean);
  const excludeSet = new Set(exclude.map(normalizeName));

  const userPrompt = `Propose 3-4 plausible European Tier 1 or Tier 2 companies for Hamming AI cold outreach research. Best-guess domains and hqCountryCode are fine. Do not fully verify HQ or fit. Only currently operating, independent companies.

Exclude these companies (do not suggest them):
${exclude.length > 0 ? exclude.map((n) => `- ${n}`).join("\n") : "- (none)"}

Light web search only if needed. Return only the JSON object with candidates.`;

  const client = createAnthropicClient(apiKey);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await client.messages.create(
      {
        model: MODEL,
        max_tokens: 1024,
        system: SYSTEM,
        output_config: { effort: "medium" },
        tools: [
          {
            type: "web_search_20260209",
            name: "web_search",
            max_uses: 2,
          },
        ],
        messages: [{ role: "user", content: userPrompt }],
      },
      { signal: controller.signal }
    );

    const text = textFromResponse(response.content);
    const parsed = extractJsonObject(text);
    const obj =
      parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : {};
    const rawList = Array.isArray(obj.candidates) ? obj.candidates : [];

    const candidates: Candidate[] = [];
    for (const item of rawList) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const companyName =
        typeof row.companyName === "string" ? row.companyName.trim() : "";
      if (!companyName) continue;
      if (excludeSet.has(normalizeName(companyName))) continue;

      const codeRaw =
        typeof row.hqCountryCode === "string"
          ? normalizeCountryCode(row.hqCountryCode)
          : "";
      // Cheap pre-filter: drop obvious non-Europe when a code is present.
      if (codeRaw.length === 2 && !isEuropeanHq(codeRaw)) continue;

      const domain =
        typeof row.domain === "string" && row.domain.trim()
          ? row.domain.trim()
          : undefined;

      const candidate: Candidate = { companyName };
      if (domain) candidate.domain = domain;
      if (codeRaw.length === 2) candidate.hqCountryCode = codeRaw;
      candidates.push(candidate);
      if (candidates.length >= 4) break;
    }

    if (candidates.length === 0) {
      return NextResponse.json({
        candidates: [],
        message: "No new candidates found.",
      });
    }

    return NextResponse.json({ candidates });
  } catch (err) {
    const aborted =
      (err instanceof Error && err.name === "AbortError") ||
      controller.signal.aborted;
    console.error("[discover]", err);
    return NextResponse.json({
      candidates: [],
      message: aborted
        ? "Discover timed out. Try again."
        : "Discover failed. Try again.",
    });
  } finally {
    clearTimeout(timer);
  }
}
