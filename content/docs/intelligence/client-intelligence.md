---
title: "Client Intelligence"
description: "Every proposal teaches the system — client psychographics, deal outcomes, and strategy patterns stored and retrieved via vector search"
section: "intelligence"
order: 2
---

# Client Intelligence — Memory That Compounds

Every proposal teaches the system. Client psychographics, deal outcomes, and strategy patterns are stored and retrieved via vector search.

## How It Works

The intelligence flywheel follows a continuous cycle: generate a proposal, extract psychographics (tone, themes, strategy), store with a vector embedding, track the deal outcome (won/lost/pending), and when the next proposal comes in for the same or a similar client, vector search retrieves the full context so the strategist can personalize the approach.

## Data Model

<div class="grid-2" style="margin-bottom: 2rem;">
  <div class="card">
    <h3>Psychographics (JSONB)</h3>
    <p>Stored per client, per org. Updated after every proposal.</p>

| Field | Example |
|-------|---------|
| preferred_tone | "professional but approachable" |
| key_themes | ["scalability", "cost savings"] |
| risks_noted | ["budget conscious"] |
| pricing_strategy_used | "value-based" |

  </div>
  <div class="card">
    <h3>Deal History (JSONB Array)</h3>
    <p>Append-only log of every proposal created for this client.</p>

| Field | Example |
|-------|---------|
| proposal_id | uuid |
| date | "2026-03-15" |
| positioning | "technical partner" |
| key_themes | ["automation"] |
| outcome | "won" |

  </div>
</div>

## Vector Search

<div class="callout callout-teal">
  <strong>How vector search works:</strong> When a new proposal is created, the brain calls <code>match_client_intelligence()</code> with the requirements text embedded via OpenAI's text-embedding-3-small (1536 dimensions). PostgreSQL's pgvector extension finds the most similar past clients using cosine similarity, returning their psychographics and deal history. The strategist uses this to personalize the approach.
</div>

## Intelligence Over Time

<div class="grid-3" style="margin-top: 1.5rem;">
  <div class="card" style="text-align: center; border-top: 3px solid var(--coral);">
    <h3 style="color: var(--coral);">Day 1</h3>
    <p>Cold start. No history. Generic but on-brand proposal using org brain knowledge.</p>
  </div>
  <div class="card" style="text-align: center; border-top: 3px solid var(--gold);">
    <h3 style="color: var(--gold-dark);">Day 30</h3>
    <p>5 proposals generated. Vector search finds similar clients. Strategy starts personalizing.</p>
  </div>
  <div class="card" style="text-align: center; border-top: 3px solid var(--teal);">
    <h3 style="color: var(--teal);">Day 90</h3>
    <p>Returning client with full context. Knows their tone, themes, what won before. Near-automatic.</p>
  </div>
</div>
