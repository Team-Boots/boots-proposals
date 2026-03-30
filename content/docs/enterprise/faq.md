---
title: "FAQ"
description: "Frequently asked questions about the Boots AI platform, architecture, and capabilities"
section: "enterprise"
order: 5
---

# Frequently Asked Questions

<div class="faq-item">
  <div class="faq-q">How long does AI proposal generation take?</div>
  <div class="faq-a">The TypeScript worker generates a proposal in 15-30 seconds using Claude Sonnet. The full brain pipeline (7 agents) takes 60-120 seconds depending on research complexity. Users see real-time progress updates via Supabase Realtime.</div>
</div>

<div class="faq-item">
  <div class="faq-q">Why Python for the brain when everything else is TypeScript?</div>
  <div class="faq-a">The brain orchestrates 7 agents with complex state management, async execution, and structured JSON output. Python's Anthropic SDK, asyncio, and the ML ecosystem are significantly more mature for this. TypeScript handles web, API, and simple jobs. They communicate via Supabase as shared state — no direct HTTP calls.</div>
</div>

<div class="faq-item">
  <div class="faq-q">How does the intelligence get smarter over time?</div>
  <div class="faq-a">Every proposal triggers a memory write: client psychographics (tone, themes, strategy) and a deal history entry are stored with a 1536-dimensional embedding. Future proposals for the same or similar clients retrieve this context via pgvector cosine similarity search. The more proposals you create, the more personalized they become.</div>
</div>

<div class="faq-item">
  <div class="faq-q">What happens if the brain service goes down?</div>
  <div class="faq-a">The TypeScript worker continues processing simple jobs (contracts, text extraction). Brain proposals stay in "queued" status until the brain comes back. No data is lost — Supabase is the system of record. Users can still use the standard AI generation path via the worker.</div>
</div>

<div class="faq-item">
  <div class="faq-q">How is this different from PandaDoc or Proposify?</div>
  <div class="faq-a">Those are template-filling tools. Boots generates proposals from scratch using AI that knows your business (org brain), remembers your clients (intelligence), and learns from outcomes (deal tracking). It's an AI-native proposal generator, not a document template editor.</div>
</div>

<div class="faq-item">
  <div class="faq-q">Can this be self-hosted?</div>
  <div class="faq-a">The architecture supports it. Next.js runs anywhere Node.js runs. The worker and brain are Docker containers. Supabase can be self-hosted. You'd need to manage your own Stripe, Anthropic, and OpenAI API keys. Not currently offered as a product, but architecturally feasible.</div>
</div>

<div class="faq-item">
  <div class="faq-q">How are secrets managed?</div>
  <div class="faq-a">17 environment variables across three deployment targets. Vercel manages web app secrets. Fly.io manages worker and brain secrets separately via <code>fly secrets set</code>. No secrets in source code, no .env files committed. Sensitive vars in Vercel cannot be viewed after setting.</div>
</div>
