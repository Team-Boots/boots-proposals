---
title: "Lessons Learned"
description: "Hard-won knowledge from building the platform — each one cost real time and debugging sessions"
section: "enterprise"
order: 4
---

# Lessons Learned

Hard-won knowledge from building this system. Each one cost real time and debugging sessions.

<div class="lesson">
  <div class="lesson-num">1</div>
  <div class="lesson-content">
    <h4>Build-Time vs Runtime Are Different Worlds</h4>
    <p>Next.js prerenders pages at build time where env vars may not exist. Runtime handles real requests where they MUST exist. We learned this the hard way when a "helpful" placeholder URL masked a broken Supabase connection in production. Rule: runtime code must throw on missing config. Build-time code can use placeholders.</p>
  </div>
</div>

<div class="lesson">
  <div class="lesson-num">2</div>
  <div class="lesson-content">
    <h4>Return-Based Auth Beats Throw-Based</h4>
    <p><code>requireSession()</code> returns <code>SessionContext | Response</code> instead of throwing. This eliminated try/catch boilerplate in every API route, made auth errors explicit in the type system, and prevented stack traces from leaking to users.</p>
  </div>
</div>

<div class="lesson">
  <div class="lesson-num">3</div>
  <div class="lesson-content">
    <h4>Reviewer Parse Failures Must Never Block Delivery</h4>
    <p>The Reviewer agent validates proposals with Claude Haiku. If Haiku returns malformed JSON (it happens), the proposal should still be delivered. We implemented a soft pass pattern — parse failure = pass with needs_human_review flag set.</p>
  </div>
</div>

<div class="lesson">
  <div class="lesson-num">4</div>
  <div class="lesson-content">
    <h4>Memory Writes Must Be Non-Fatal</h4>
    <p>The Memory Node (step 7 in the brain pipeline) runs AFTER the proposal is committed. If the OpenAI embedding API is down, the user still gets their proposal. Intelligence accumulation is valuable but never worth blocking delivery.</p>
  </div>
</div>

<div class="lesson">
  <div class="lesson-num">5</div>
  <div class="lesson-content">
    <h4>Promise.allSettled Over Promise.all</h4>
    <p>When fetching usage counts across 6 tables, one failed query shouldn't crash the entire response. <code>Promise.allSettled()</code> gives you partial results. We only use <code>Promise.all()</code> when ALL results are truly required to proceed.</p>
  </div>
</div>

<div class="lesson">
  <div class="lesson-num">6</div>
  <div class="lesson-content">
    <h4>One Change Per Branch, Always</h4>
    <p>Batching unrelated changes makes root cause analysis impossible when something breaks. We enforce: one logical change per branch, one branch per PR. It feels slower but catches issues faster.</p>
  </div>
</div>

<div class="lesson">
  <div class="lesson-num">7</div>
  <div class="lesson-content">
    <h4>Vercel and Fly.io Are Separate Worlds</h4>
    <p>Secrets set in Vercel don't propagate to Fly.io. The worker and brain have their own env vars managed via <code>fly secrets set</code>. We've been burned by updating one and forgetting the other. Now it's in the deployment checklist.</p>
  </div>
</div>

<div class="lesson">
  <div class="lesson-num">8</div>
  <div class="lesson-content">
    <h4>Solo Founder Architecture: Optimize for Debuggability</h4>
    <p>As a solo builder, the ability to debug at 2 AM matters more than theoretical scalability. PostgreSQL polling is debuggable with a SQL query. Message brokers add infrastructure I'd have to monitor alone. Every architectural choice was filtered through: "Can I debug this by myself?"</p>
  </div>
</div>
