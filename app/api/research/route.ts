import type Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { createAnthropicClient } from "@/lib/anthropic";
import { TIER_PROMPT_BLOCK } from "@/lib/tiers";
import type { Contact, ResearchResponse } from "@/lib/types";
import {
  classifyResearchPayload,
  extractJsonObject,
  thinFallbackBrief,
} from "@/lib/validate-brief";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = "claude-sonnet-5";
const TIMEOUT_MS = 45_000;

const SYSTEM = `You are a sales research analyst for Hamming AI, a voice agent QA and monitoring platform.

TERRITORY (hard constraint): Only companies with global/primary HQ in Europe are in scope (EU member states + United Kingdom + Norway + Switzerland + Iceland).

STEP 1 (mandatory, before anything else): Determine the company's global/primary headquarters country. Return hqCountryCode as ISO 3166-1 alpha-2 (e.g. "DE", "GB", "US"). Optionally include hqCountry as a human-readable label for display only.

If HQ is NOT in Europe:
Return ONLY this JSON (no tiering, no ICP, no opener, no discovery, no objection):
{
  "inTerritory": false,
  "hqCountryCode": "US",
  "hqCountry": "United States",
  "snapshot": ["One short line on what they do / why excluded."]
}

If HQ IS in Europe:
${TIER_PROMPT_BLOCK}

Research with web search: what they do, voice AI use/building, funding/news, job postings, voice vendors (Vapi, Retell, Bland, ElevenLabs, Deepgram), QA pain, compliance (HIPAA, SOC2, GDPR).

Return ONLY this JSON:
{
  "inTerritory": true,
  "hqCountryCode": "DE",
  "hqCountry": "Germany",
  "tier": 1 | 2 | 3,
  "icpScore": 1 | 2 | 3 | 4 | 5,
  "tierJustification": "one line why this tier",
  "snapshot": ["short bullet fragment", "short bullet fragment"],
  "whyNow": ["short bullet fragment"],
  "openingAngle": ["short angle cue, not a scripted line"],
  "discoveryQuestions": ["short direct q1", "q2", "q3"],
  "objection": { "likely": "...", "angle": "cue max ~12 words" },
  "evidenceNotes": "optional; Limited public signal if thin"
}

STYLE RULES (critical):
- Never use em dashes (Unicode U+2014) or en dashes. Prefer commas, periods, colons, or parentheses.
- snapshot: 2-3 short bullet fragments (not a paragraph).
- whyNow: 1-2 short bullet fragments.
- openingAngle: 1-2 fragments describing the ANGLE to take, NOT a quoted cold-call script, NOT first-person scripted sentences.
- Ban generic AI-SDR phrasing: "I've been following...", "I noticed that...", "Curious how...", "I wanted to reach out because...". Give the angle, not the line.
- discoveryQuestions: 3 short, direct questions.
- objection.angle: short cue, max ~12 words.

ICP 5 = strongest Hamming fit. Score 1 = weak. Be specific. No filler.`;

type Body = {
  companyName?: string;
  domain?: string;
  contacts?: Contact[];
};

function textFromResponse(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { status?: number; error?: { type?: string } };
  return e.status === 429 || e.error?.type === "rate_limit_error";
}

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        status: "error",
        errorMessage:
          "ANTHROPIC_API_KEY is not set. Add it to .env.local or use Load sample.",
      } satisfies ResearchResponse,
      { status: 503 }
    );
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json(
      { status: "error", errorMessage: "Invalid JSON body" } satisfies ResearchResponse,
      { status: 400 }
    );
  }

  const companyName = body.companyName?.trim();
  if (!companyName) {
    return NextResponse.json(
      {
        status: "error",
        errorMessage: "companyName is required",
      } satisfies ResearchResponse,
      { status: 400 }
    );
  }

  const domain = body.domain?.trim();
  const contacts = body.contacts ?? [];
  const contactLine =
    contacts.length > 0
      ? `Known contacts: ${contacts
          .map((c) =>
            [c.name, c.title, c.linkedinUrl].filter(Boolean).join(", ")
          )
          .join("; ")}`
      : "";

  const userPrompt = `Research this company for a Hamming AI cold call brief.

Company: ${companyName}
${domain ? `Domain: ${domain}` : ""}
${contactLine}

HQ country FIRST (hqCountryCode ISO alpha-2). If not Europe, return the minimal out-of-territory JSON only. Otherwise return the full bullet-style brief. Return only the JSON object.`;

  const client = createAnthropicClient(apiKey);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await client.messages.create(
      {
        model: MODEL,
        max_tokens: 2048,
        system: SYSTEM,
        output_config: { effort: "medium" },
        tools: [
          {
            type: "web_search_20260209",
            name: "web_search",
            max_uses: 3,
          },
        ],
        messages: [{ role: "user", content: userPrompt }],
      },
      { signal: controller.signal }
    );

    const text = textFromResponse(response.content);
    const parsed = extractJsonObject(text);

    if (!parsed) {
      // Completed call, sparse/unparseable evidence → thin (not a timeout).
      return NextResponse.json({
        status: "thin",
        brief: thinFallbackBrief(companyName),
      } satisfies ResearchResponse);
    }

    const classified = classifyResearchPayload(parsed);
    if (classified.kind === "out_of_territory") {
      return NextResponse.json({
        status: "out_of_territory",
        brief: classified.brief,
      } satisfies ResearchResponse);
    }

    return NextResponse.json({
      status: classified.thin ? "thin" : "ready",
      brief: classified.brief,
    } satisfies ResearchResponse);
  } catch (err) {
    const aborted =
      (err instanceof Error && err.name === "AbortError") ||
      controller.signal.aborted;

    if (aborted) {
      // Timeout must not masquerade as a tiered thin brief.
      return NextResponse.json({
        status: "error",
        errorMessage: "Research timed out. Try Re-run.",
      } satisfies ResearchResponse);
    }

    if (isRateLimitError(err)) {
      return NextResponse.json(
        {
          status: "error",
          errorMessage: "Rate limited. Try Re-run.",
        } satisfies ResearchResponse,
        { status: 429 }
      );
    }

    const message =
      err instanceof Error ? err.message : "Research failed unexpectedly";
    console.error("[research]", message);
    return NextResponse.json({
      status: "error",
      errorMessage: message,
    } satisfies ResearchResponse);
  } finally {
    clearTimeout(timer);
  }
}
