> ## Documentation Index
> Fetch the complete documentation index at: https://code.claude.com/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# Orchestrate teams of Claude Code sessions

> Coordinate multiple Claude Code instances working together as a team, with shared tasks, inter-agent messaging, and centralized management.

<Warning>
  Agent teams are experimental and disabled by default. Enable them by adding `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` to your [settings.json](/en/settings) or environment. Agent teams have [known limitations](#limitations) around session resumption, task coordination, and shutdown behavior.
</Warning>

Agent teams let you coordinate multiple Claude Code instances working together. One session acts as the team lead, coordinating work, assigning tasks, and synthesizing results. Teammates work independently, each in its own context window, and communicate directly with each other.

Unlike [subagents](/en/sub-agents), which run within a single session and can only report back to the main agent, you can also interact with individual teammates directly without going through the lead.

This page covers:

* [When to use agent teams](#when-to-use-agent-teams), including best use cases and how they compare with subagents
* [Starting a team](#start-your-first-agent-team)
* [Controlling teammates](#control-your-agent-team), including display modes, task assignment, and delegation
* [Best practices for parallel work](#best-practices)

## When to use agent teams

Agent teams are most effective for tasks where parallel exploration adds real value. See [use case examples](#use-case-examples) for full scenarios. The strongest use cases are:

* **Research and review**: multiple teammates can investigate different aspects of a problem simultaneously, then share and challenge each other's findings
* **New modules or features**: teammates can each own a separate piece without stepping on each other
* **Debugging with competing hypotheses**: teammates test different theories in parallel and converge on the answer faster
* **Cross-layer coordination**: changes that span frontend, backend, and tests, each owned by a different teammate

Agent teams add coordination overhead and use significantly more tokens than a single session. They work best when teammates can operate independently. For sequential tasks, same-file edits, or work with many dependencies, a single session or [subagents](/en/sub-agents) are more effective.

### Compare with subagents

Both agent teams and [subagents](/en/sub-agents) let you parallelize work, but they operate differently. Choose based on whether your workers need to communicate with each other:

|                   | Subagents                                        | Agent teams                                         |
| :---------------- | :----------------------------------------------- | :-------------------------------------------------- |
| **Context**       | Own context window; results return to the caller | Own context window; fully independent               |
| **Communication** | Report results back to the main agent only       | Teammates message each other directly               |
| **Coordination**  | Main agent manages all work                      | Shared task list with self-coordination             |
| **Best for**      | Focused tasks where only the result matters      | Complex work requiring discussion and collaboration |
| **Token cost**    | Lower: results summarized back to main context   | Higher: each teammate is a separate Claude instance |

Use subagents when you need quick, focused workers that report back. Use agent teams when teammates need to share findings, challenge each other, and coordinate on their own.

## Enable agent teams

Agent teams are disabled by default. Enable them by setting the `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` environment variable to `1`, either in your shell environment or through [settings.json](/en/settings):

```json settings.json theme={null}
{
  "env": {
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1"
  }
}
```

## Start your first agent team

After enabling agent teams, tell Claude to create an agent team and describe the task and the team structure you want in natural language. Claude creates the team, spawns teammates, and coordinates work based on your prompt.

This example works well because the three roles are independent and can explore the problem without waiting on each other:

```
I'm designing a CLI tool that helps developers track TODO comments across
their codebase. Create an agent team to explore this from different angles: one
teammate on UX, one on technical architecture, one playing devil's advocate.
```

From there, Claude creates a team with a [shared task list](/en/interactive-mode#task-list), spawns teammates for each perspective, has them explore the problem, synthesizes findings, and attempts to [clean up the team](#clean-up-the-team) when finished.

The lead's terminal lists all teammates and what they're working on. Use Shift+Up/Down to select a teammate and message them directly.

If you want each teammate in its own split pane, see [Choose a display mode](#choose-a-display-mode).

## Control your agent team

Tell the lead what you want in natural language. It handles team coordination, task assignment, and delegation based on your instructions.

### Choose a display mode

Agent teams support two display modes:

* **In-process**: all teammates run inside your main terminal. Use Shift+Up/Down to select a teammate and type to message them directly. Works in any terminal, no extra setup required.
* **Split panes**: each teammate gets its own pane. You can see everyone's output at once and click into a pane to interact directly. Requires tmux, or iTerm2.

<Note>
  `tmux` has known limitations on certain operating systems and traditionally works best on macOS. Using `tmux -CC` in iTerm2 is the suggested entrypoint into `tmux`.
</Note>

The default is `"auto"`, which uses split panes if you're already running inside a tmux session, and in-process otherwise. The `"tmux"` setting enables split-pane mode and auto-detects whether to use tmux or iTerm2 based on your terminal. To override, set `teammateMode` in your [settings.json](/en/settings):

```json  theme={null}
{
  "teammateMode": "in-process"
}
```

To force in-process mode for a single session, pass it as a flag:

```bash  theme={null}
claude --teammate-mode in-process
```

Split-pane mode requires either [tmux](https://github.com/tmux/tmux/wiki) or iTerm2 with the [`it2` CLI](https://github.com/mkusaka/it2). To install manually:

* **tmux**: install through your system's package manager. See the [tmux wiki](https://github.com/tmux/tmux/wiki/Installing) for platform-specific instructions.
* **iTerm2**: install the [`it2` CLI](https://github.com/mkusaka/it2), then enable the Python API in **iTerm2 → Settings → General → Magic → Enable Python API**.

### Specify teammates and models

Claude decides the number of teammates to spawn based on your task, or you can specify exactly what you want:

```
Create a team with 4 teammates to refactor these modules in parallel.
Use Sonnet for each teammate.
```

### Require plan approval for teammates

For complex or risky tasks, you can require teammates to plan before implementing. The teammate works in read-only plan mode until the lead approves their approach:

```
Spawn an architect teammate to refactor the authentication module.
Require plan approval before they make any changes.
```

When a teammate finishes planning, it sends a plan approval request to the lead. The lead reviews the plan and either approves it or rejects it with feedback. If rejected, the teammate stays in plan mode, revises based on the feedback, and resubmits. Once approved, the teammate exits plan mode and begins implementation.

The lead makes approval decisions autonomously. To influence the lead's judgment, give it criteria in your prompt, such as "only approve plans that include test coverage" or "reject plans that modify the database schema."

### Use delegate mode

Without delegate mode, the lead sometimes starts implementing tasks itself instead of waiting for teammates. Delegate mode prevents this by restricting the lead to coordination-only tools: spawning, messaging, shutting down teammates, and managing tasks.

This is useful when you want the lead to focus entirely on orchestration, such as breaking down work, assigning tasks, and synthesizing results, without touching code directly.

To enable it, start a team first, then press Shift+Tab to cycle into delegate mode.

### Talk to teammates directly

Each teammate is a full, independent Claude Code session. You can message any teammate directly to give additional instructions, ask follow-up questions, or redirect their approach.

* **In-process mode**: use Shift+Up/Down to select a teammate, then type to send them a message. Press Enter to view a teammate's session, then Escape to interrupt their current turn. Press Ctrl+T to toggle the task list.
* **Split-pane mode**: click into a teammate's pane to interact with their session directly. Each teammate has a full view of their own terminal.

### Assign and claim tasks

The shared task list coordinates work across the team. The lead creates tasks and teammates work through them. Tasks have three states: pending, in progress, and completed. Tasks can also depend on other tasks: a pending task with unresolved dependencies cannot be claimed until those dependencies are completed.

The lead can assign tasks explicitly, or teammates can self-claim:

* **Lead assigns**: tell the lead which task to give to which teammate
* **Self-claim**: after finishing a task, a teammate picks up the next unassigned, unblocked task on its own

Task claiming uses file locking to prevent race conditions when multiple teammates try to claim the same task simultaneously.

### Shut down teammates

To gracefully end a teammate's session:

```
Ask the researcher teammate to shut down
```

The lead sends a shutdown request. The teammate can approve, exiting gracefully, or reject with an explanation.

### Clean up the team

When you're done, ask the lead to clean up:

```
Clean up the team
```

This removes the shared team resources. When the lead runs cleanup, it checks for active teammates and fails if any are still running, so shut them down first.

<Warning>
  Always use the lead to clean up. Teammates should not run cleanup because their team context may not resolve correctly, potentially leaving resources in an inconsistent state.
</Warning>

### Enforce quality gates with hooks

Use [hooks](/en/hooks) to enforce rules when teammates finish work or tasks complete:

* [`TeammateIdle`](/en/hooks#teammateidle): runs when a teammate is about to go idle. Exit with code 2 to send feedback and keep the teammate working.
* [`TaskCompleted`](/en/hooks#taskcompleted): runs when a task is being marked complete. Exit with code 2 to prevent completion and send feedback.

## How agent teams work

This section covers the architecture and mechanics behind agent teams. If you want to start using them, see [Control your agent team](#control-your-agent-team) above.

### How Claude starts agent teams

There are two ways agent teams get started:

* **You request a team**: give Claude a task that benefits from parallel work and explicitly ask for an agent team. Claude creates one based on your instructions.
* **Claude proposes a team**: if Claude determines your task would benefit from parallel work, it may suggest creating a team. You confirm before it proceeds.

In both cases, you stay in control. Claude won't create a team without your approval.

### Architecture

An agent team consists of:

| Component     | Role                                                                                       |
| :------------ | :----------------------------------------------------------------------------------------- |
| **Team lead** | The main Claude Code session that creates the team, spawns teammates, and coordinates work |
| **Teammates** | Separate Claude Code instances that each work on assigned tasks                            |
| **Task list** | Shared list of work items that teammates claim and complete                                |
| **Mailbox**   | Messaging system for communication between agents                                          |

See [Choose a display mode](#choose-a-display-mode) for display configuration options. Teammate messages arrive at the lead automatically.

The system manages task dependencies automatically. When a teammate completes a task that other tasks depend on, blocked tasks unblock without manual intervention.

Teams and tasks are stored locally:

* **Team config**: `~/.claude/teams/{team-name}/config.json`
* **Task list**: `~/.claude/tasks/{team-name}/`

The team config contains a `members` array with each teammate's name, agent ID, and agent type. Teammates can read this file to discover other team members.

### Permissions

Teammates start with the lead's permission settings. If the lead runs with `--dangerously-skip-permissions`, all teammates do too. After spawning, you can change individual teammate modes, but you can't set per-teammate modes at spawn time.

### Context and communication

Each teammate has its own context window. When spawned, a teammate loads the same project context as a regular session: CLAUDE.md, MCP servers, and skills. It also receives the spawn prompt from the lead. The lead's conversation history does not carry over.

**How teammates share information:**

* **Automatic message delivery**: when teammates send messages, they're delivered automatically to recipients. The lead doesn't need to poll for updates.
* **Idle notifications**: when a teammate finishes and stops, they automatically notify the lead.
* **Shared task list**: all agents can see task status and claim available work.

**Teammate messaging:**

* **message**: send a message to one specific teammate
* **broadcast**: send to all teammates simultaneously. Use sparingly, as costs scale with team size.

### Token usage

Agent teams use significantly more tokens than a single session. Each teammate has its own context window, and token usage scales with the number of active teammates. For research, review, and new feature work, the extra tokens are usually worthwhile. For routine tasks, a single session is more cost-effective. See [agent team token costs](/en/costs#agent-team-token-costs) for usage guidance.

## Use case examples

These examples show how agent teams handle tasks where parallel exploration adds value.

### Run a parallel code review

A single reviewer tends to gravitate toward one type of issue at a time. Splitting review criteria into independent domains means security, performance, and test coverage all get thorough attention simultaneously. The prompt assigns each teammate a distinct lens so they don't overlap:

```
Create an agent team to review PR #142. Spawn three reviewers:
- One focused on security implications
- One checking performance impact
- One validating test coverage
Have them each review and report findings.
```

Each reviewer works from the same PR but applies a different filter. The lead synthesizes findings across all three after they finish.

### Investigate with competing hypotheses

When the root cause is unclear, a single agent tends to find one plausible explanation and stop looking. The prompt fights this by making teammates explicitly adversarial: each one's job is not only to investigate its own theory but to challenge the others'.

```
Users report the app exits after one message instead of staying connected.
Spawn 5 agent teammates to investigate different hypotheses. Have them talk to
each other to try to disprove each other's theories, like a scientific
debate. Update the findings doc with whatever consensus emerges.
```

The debate structure is the key mechanism here. Sequential investigation suffers from anchoring: once one theory is explored, subsequent investigation is biased toward it.

With multiple independent investigators actively trying to disprove each other, the theory that survives is much more likely to be the actual root cause.

## Best practices

### Give teammates enough context

Teammates load project context automatically, including CLAUDE.md, MCP servers, and skills, but they don't inherit the lead's conversation history. See [Context and communication](#context-and-communication) for details. Include task-specific details in the spawn prompt:

```
Spawn a security reviewer teammate with the prompt: "Review the authentication module
at src/auth/ for security vulnerabilities. Focus on token handling, session
management, and input validation. The app uses JWT tokens stored in
httpOnly cookies. Report any issues with severity ratings."
```

### Size tasks appropriately

* **Too small**: coordination overhead exceeds the benefit
* **Too large**: teammates work too long without check-ins, increasing risk of wasted effort
* **Just right**: self-contained units that produce a clear deliverable, such as a function, a test file, or a review

<Tip>
  The lead breaks work into tasks and assigns them to teammates automatically. If it isn't creating enough tasks, ask it to split the work into smaller pieces. Having 5-6 tasks per teammate keeps everyone productive and lets the lead reassign work if someone gets stuck.
</Tip>

### Wait for teammates to finish

Sometimes the lead starts implementing tasks itself instead of waiting for teammates. If you notice this:

```
Wait for your teammates to complete their tasks before proceeding
```

### Start with research and review

If you're new to agent teams, start with tasks that have clear boundaries and don't require writing code: reviewing a PR, researching a library, or investigating a bug. These tasks show the value of parallel exploration without the coordination challenges that come with parallel implementation.

### Avoid file conflicts

Two teammates editing the same file leads to overwrites. Break the work so each teammate owns a different set of files.

### Monitor and steer

Check in on teammates' progress, redirect approaches that aren't working, and synthesize findings as they come in. Letting a team run unattended for too long increases the risk of wasted effort.

## Troubleshooting

### Teammates not appearing

If teammates aren't appearing after you ask Claude to create a team:

* In in-process mode, teammates may already be running but not visible. Press Shift+Down to cycle through active teammates.
* Check that the task you gave Claude was complex enough to warrant a team. Claude decides whether to spawn teammates based on the task.
* If you explicitly requested split panes, ensure tmux is installed and available in your PATH:
  ```bash  theme={null}
  which tmux
  ```
* For iTerm2, verify the `it2` CLI is installed and the Python API is enabled in iTerm2 preferences.

### Too many permission prompts

Teammate permission requests bubble up to the lead, which can create friction. Pre-approve common operations in your [permission settings](/en/permissions) before spawning teammates to reduce interruptions.

### Teammates stopping on errors

Teammates may stop after encountering errors instead of recovering. Check their output using Shift+Up/Down in in-process mode or by clicking the pane in split mode, then either:

* Give them additional instructions directly
* Spawn a replacement teammate to continue the work

### Lead shuts down before work is done

The lead may decide the team is finished before all tasks are actually complete. If this happens, tell it to keep going. You can also tell the lead to wait for teammates to finish before proceeding if it starts doing work instead of delegating.

### Orphaned tmux sessions

If a tmux session persists after the team ends, it may not have been fully cleaned up. List sessions and kill the one created by the team:

```bash  theme={null}
tmux ls
tmux kill-session -t <session-name>
```

## Limitations

Agent teams are experimental. Current limitations to be aware of:

* **No session resumption with in-process teammates**: `/resume` and `/rewind` do not restore in-process teammates. After resuming a session, the lead may attempt to message teammates that no longer exist. If this happens, tell the lead to spawn new teammates.
* **Task status can lag**: teammates sometimes fail to mark tasks as completed, which blocks dependent tasks. If a task appears stuck, check whether the work is actually done and update the task status manually or tell the lead to nudge the teammate.
* **Shutdown can be slow**: teammates finish their current request or tool call before shutting down, which can take time.
* **One team per session**: a lead can only manage one team at a time. Clean up the current team before starting a new one.
* **No nested teams**: teammates cannot spawn their own teams or teammates. Only the lead can manage the team.
* **Lead is fixed**: the session that creates the team is the lead for its lifetime. You can't promote a teammate to lead or transfer leadership.
* **Permissions set at spawn**: all teammates start with the lead's permission mode. You can change individual teammate modes after spawning, but you can't set per-teammate modes at spawn time.
* **Split panes require tmux or iTerm2**: the default in-process mode works in any terminal. Split-pane mode isn't supported in VS Code's integrated terminal, Windows Terminal, or Ghostty.

<Tip>
  **`CLAUDE.md` works normally**: teammates read `CLAUDE.md` files from their working directory. Use this to provide project-specific guidance to all teammates.
</Tip>

## Next steps

Explore related approaches for parallel work and delegation:

* **Lightweight delegation**: [subagents](/en/sub-agents) spawn helper agents for research or verification within your session, better for tasks that don't need inter-agent coordination
* **Manual parallel sessions**: [Git worktrees](/en/common-workflows#run-parallel-claude-code-sessions-with-git-worktrees) let you run multiple Claude Code sessions yourself without automated team coordination
* **Compare approaches**: see the [subagent vs agent team](/en/features-overview#compare-similar-features) comparison for a side-by-side breakdown



#What we need to do 

. CI pipeline
deploy.yml
Added worker/** to the paths filter so worker changes trigger CI.
Included middleware.ts, next.config.ts, package.json, and package-lock.json in paths.
Introduced check-changes job to detect changes in both boots-brain/ and worker/.
Added deploy-worker job to deploy boots-proposal-worker when worker/** changes.
Renamed check-brain-changes to check-changes and wired it to both deploy jobs.
pr.yml
Added npm test -- --run so tests run on every PR.



Auth, Pilot Invites, and Magic Onboarding Fix Plan

1. Google OAuth Fix (401 invalid_client / "OAuth client was not found")

Root cause: The error indicates the OAuth client in Supabase does not match a valid client in Google Cloud Console. This is a configuration issue, not an application code bug.

Required steps (manual, in Supabase and Google Cloud Console):

A. Google Cloud Console





Go to Google Cloud Console > APIs & Services > Credentials



Create OAuth 2.0 Client ID (or verify existing one):





Application type: Web application



Name: e.g. Boots Proposals Web



Authorized JavaScript origins:





https://boots-proposals.vercel.app



http://localhost:3000 (for local dev)



Authorized redirect URIs:





Get from Supabase Dashboard: Auth > Providers > Google — copy the callback URL shown there (format: https://<project-ref>.supabase.co/auth/v1/callback)



Add this exact URL to Google Cloud Console



Copy the Client ID and Client Secret

B. Supabase Dashboard





Go to Authentication > Providers > Google



Enable Google provider



Paste Client ID and Client Secret from Google Cloud



Redirect URLs (Supabase): Authentication > URL Configuration





Site URL: https://boots-proposals.vercel.app



Add to Redirect URLs: https://boots-proposals.vercel.app/auth/callback

C. Optional code safeguard

If some Google Workspace orgs block sign-in, add explicit email scope in app/(public)/login/page.tsx:

options: {
  redirectTo: `${window.location.origin}/auth/callback`,
  scopes: 'https://www.googleapis.com/auth/userinfo.email',
},



2. Pilot Invite Codes — Fix and Public Launch Prep

Current state:





Email signup: invite code validated in app/api/auth/signup/route.ts (atomic claim + signup)



Google signup: OAuth callback → /signup/complete → user enters code → POST /api/auth/google-complete



Invite codes live in invite_codes table (BOOTS-PILOT-001 through 010); single-use

Tasks:







Task



Description





Verify Google flow



Ensure /signup/complete is reachable after Google callback. Add /signup/complete to PUBLIC_PATHS if users without session ever land there (e.g. callback failure). Current flow: session is set before redirect — no change needed unless edge cases found.





Add more codes



Document: run SQL in Supabase to add BOOTS-PILOT-011+ as needed (see go-live-prep/021826-complete-priority-0-invite-code-gating-summary.md)





Public launch toggle



Add env var NEXT_PUBLIC_REQUIRE_INVITE_CODE (default: true). When false: signup and Google-complete skip invite validation; login unchanged. Implement in signup route and google-complete route.

Flow diagram:

flowchart TB
  subgraph EmailSignup [Email Signup]
    A1[Signup Form] --> A2{Invite Required?}
    A2 -->|Yes| A3[Validate code in signup API]
    A2 -->|No| A4[Skip validation]
    A3 --> A5[Create account]
    A4 --> A5
  end
  subgraph GoogleSignup [Google Signup]
    G1[OAuth Callback] --> G2{Has invite?}
    G2 -->|No| G3[Redirect to /signup/complete]
    G2 -->|Yes| G4[/proposals]
    G3 --> G5[Enter code, POST google-complete]
    G5 --> G4
  end



3. Magic Onboarding (Website Scrape → Org Brain)

Current architecture:





components/MagicOnboarding.tsx: shown on /proposals when completed_onboarding is false



app/api/brain/onboard/route.ts: proxies to boots-brain



boots-brain/main.py: /onboard_company — Jina Reader scrape + Claude Haiku extraction → org_brain + agent_runs



Realtime subscriptions on agent_runs and org_brain drive live UI updates

Tasks:







Task



Description





Env verification



Ensure BOOTS_BRAIN_URL (default: https://boots-brain.fly.dev) and BRAIN_API_SECRET are set in Vercel production. Sync script should mirror these to Fly.io.





Error handling



If /api/brain/onboard returns 502 (brain unreachable), MagicOnboarding.tsx already shows "Failed to start scan". Add retry button and clearer messaging: "Brain service starting — retry in 30s."





Jina Reader fallback



Jina Reader (https://r.jina.ai/{url}) may rate-limit or fail. Consider adding a user-facing message when HTTP != 200: "This website couldn't be scraped. Try a different URL or enter details manually."





Skip option



Verify "Skip for now" in MagicOnboarding correctly sets completed_onboarding via PATCH /api/org and dismisses the modal.





Test flow



E2E: new user → /proposals → MagicOnboarding → enter URL → scan → review → save → brain populated.



Summary of Files to Change







File



Change





app/(public)/login/page.tsx



(Optional) Add email scope to Google OAuth options





app/api/auth/signup/route.ts



When NEXT_PUBLIC_REQUIRE_INVITE_CODE=false, skip invite validation





app/api/auth/google-complete/route.ts



When invite not required, auto-succeed for new Google users





components/MagicOnboarding.tsx



Improve 502/retry messaging; ensure skip flow works





go-live-prep/



Add doc: INVITE_GATING_PUBLIC_LAUNCH.md with env toggle instructions



Implementation Order





Google OAuth — Configuration in Supabase + Google Cloud (manual, no code). Test login.



Pilot invites — Add NEXT_PUBLIC_REQUIRE_INVITE_CODE toggle and document; verify existing flow.





## 3. Enhancements

### Needed for Scale

1.  Add e-signatures and invoicing:  This completes the Proposal, Contract, Invoice, Payment pipeline.  This allows user data to be secured with legal binding e-Signature 

2. Add New Quotes Feature: Quoting software simplifies the process of generating and sending professional sales quotes. It helps teams price deals and present terms in a succinct manner using design templates, pricing tables, and automated systems. Users that use Boots Portal can reduce manual errors and accelerate sales processes, making it easier to respond to customer inquiries with polished, accurate quotes. Built-in features like version control, interactive pricing, and automated follow-ups can also streamline deal efficiency.  While quoting tools focus on creating accurate, repeatable quotes at speed, some organizations require deeper configuration or pricing controls that fall under CPQ (Configure, Price Quote) solutions.Boots Portal should allow teams to generate customized quotes in minutes. Use dynamic pricing tables and data from their CRM to create quotes that are accurate and tailored to every customer. 

    2.1 Need the ability to find out in real time when the user opened, viewed and signed the contract. 

3.  User Authentication.  Users should be able to login and manage thier contracts, reports, and proposals.

4.  Bulk Import:  Allows legacy documents to be managed in one convienent location.

5.  Payment Integration:  Create online payment options, allowing recipients to pay immediately using their method of choice. Work with trusted payment gateways to ensure security and confidentiality.  Collecting payments is one of the most critical steps in business. Users should be able to complete the entire transaction process, including signing and paying, without ever leaving the Boots Portal 

6.  The templates need work so that it can automate document creation with customizable templates.  There should be examples to begin with that guides the user on what is the gold standard so that it prevents issues when generating the proposal, contract or report. 

7.  Add smart content feature so the system adapts documents to the recipients requirements.  

8.  Create contracts quicker by building powerful, on brand agreements that will help their business standout by leveraging custom templates, reusable blocks or an intuitive drag-and-drop editor.

9.  View real-time reporting and analytics:  Users stay informed with automated email notifications, alerting them instantly when recipients open and complete documents.

10.  Security:  This needs to be enterprise-grade security for sensitive agreements.  The e-Signature software should be E-SIGN, UETA and HIPAA compliant. Also backed by SOC 2 certification so users can sign with total confidence.

11.  Improve the system design for proposal generation where we include enhanced error handling and frontend fixes with backed API improvements.  


High Level Architecture
React Frontend
Next.js Interface
→
File Processing
PDF & Document Parser
↓
AI Processing
Claude API Integration
→
Template Engine
Dynamic Content Generation
↓
Error Handling
JSON Validation & Recovery
→
User Feedback
Status & Progress Indicators
Full interactive architecture diagram available in supplementary materials

## 4.  Future Enhancements 

1. Integrate existing payment processing software directly into Boots Portal and integrates with most popular enterprise CRM and productivity applications, to reduce errors and streamline business processes.



Project Phases

Phase 1
Critical Bug Fixes

Fix JSON parsing errors in proposal generation
Resolve PDF upload and text extraction issues
Debug template loading functionality
Implement comprehensive error logging

Phase 2
User Experience Enhancements

Add content loading indicators
Improve file upload feedback
Streamline proposal creation workflow
Enhance error messages and user guidance

Phase 3
Template System Rebuild

Rebuild template loading mechanism
Add template management interface
Create default template library
Implement template validation

Phase 4
Testing & Optimization

Comprehensive end-to-end testing
Performance optimization
User acceptance testing
Documentation and training materials
