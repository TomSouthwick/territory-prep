# Territory Prep

Single-page demo tool for Hamming AI territory + cold call research.

## Quick start

```bash
cp .env.example .env.local
# Add your key (optional for Load sample):
# ANTHROPIC_API_KEY=sk-ant-...

npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Load sample** works with zero API dependency (pre-baked briefs in `data/sample-accounts.json`).

Live research uses Claude Sonnet 5 (`claude-sonnet-5`) with web search via `POST /api/research`.

## Features

- Add companies one at a time or import a Sales Navigator CSV
- Tier 1 / 2 / 3 segmentation (regulated production → voice-native → exploratory)
- Territory Map + call brief slide-over (opener, discovery Qs, objection angle)
- Re-run per account; session persisted in `localStorage`
