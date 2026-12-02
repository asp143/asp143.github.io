---
title: How to Measure Your AI Workflow Without Fooling Yourself
description: Fast suggestions can hide review and rework. A practical measurement plan for finding out whether an AI workflow improves delivery, without pretending the experiment is already done.
pubDate: 2026-12-28
tags:
  - ai
  - engineering
  - productivity
  - developer-workflow
  - measurement
draft: false
---

A fast first draft feels like progress. Sometimes it is. Sometimes the time saved comes back as review, debugging, and cleanup later in the day.

That makes “did AI help?” harder to answer than checking how quickly the agent stopped typing.

I have written about using agents and owning their output. The next useful question is how to measure the workflow rather than trust the feeling. This is a plan for doing that, not a report of an experiment I have already run.

## Perceived speed is a hypothesis

In METR's [early-2025 randomized study](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/), 16 experienced open-source developers worked on 246 tasks in repositories they knew. With the AI tools available in that study, they took 19% longer on average. Afterward, they estimated that AI had made them 20% faster.

That gap is a reason to measure. It is not proof that today's tools slow every developer down.

The study concerned a particular population, task mix, and tool generation, primarily Cursor with Claude 3.5/3.7 Sonnet. METR's [February 2026 follow-up](https://metr.org/blog/2026-02-24-uplift-update/) says newer tools likely offer more benefit, while explaining why selection effects and measurement difficulties make its newer estimates unreliable.

Both points matter: intuition can be wrong, and an old result should not become a permanent verdict on a moving toolchain.

## Define the finish line before timing it

For a software change, I would measure time to a review-ready result that satisfies an agreed acceptance checklist. That includes reading the task, gathering context, implementing, running checks, inspecting the result, and correcting issues found before handoff.

Then I would track review and rework separately. Otherwise a workflow can look faster by handing unfinished work to somebody else.

My [completion-contract post](/blog/your-ai-agent-says-done/) explains why “the build passed” is not the same as “the experience works.” Use the same completion standard in both conditions. A stricter review of manual work would bias the comparison just as much as overlooking agent mistakes.

## Make the comparison fair enough to be useful

Choose a reasonably narrow task family: small backend fixes, for example, rather than mixing a one-line copy change with a payment migration.

For tasks that are safe to do either way, randomly assign AI-assisted or unassisted work before starting. Record a rough complexity estimate and familiarity with the area before seeing the result.

Do not implement the same task twice and call the second attempt a clean comparison. You have already learned the problem. Use separate tasks, inspect whether the groups are reasonably balanced, and admit that a small personal sample will remain noisy.

Keep the workflow stable long enough to understand it. Record the model, tools, instruction files, and major configuration changes. If you replace the model halfway through, do not pretend the whole sample measured one setup.

## Keep a small task log

I would start with these fields:

```text
Task and category:
Assigned condition: AI-assisted / unassisted
Estimated complexity and prior familiarity:
Active work minutes:
Elapsed time to review-ready:
Review and rework minutes:
Acceptance checks and result:
Defects found after handoff:
Tool cost:
Notes on interruptions or unusual failures:
```

Active work and elapsed time answer different questions. An agent may take longer while freeing me to do something else. Or a nominally quick run may demand constant supervision.

Log the intervals consistently. If two tasks run concurrently, do not count the same human minute twice when totaling effort. Keep waiting time visible rather than silently removing it from one condition.

For defects after handoff, choose the same observation window for every task. A change merged yesterday has had less opportunity to reveal a problem than one merged last month.

## Look for the mechanism, not just an average

A single overall number can conceal a useful boundary. AI might help with unfamiliar APIs while hurting on small changes in code I know well. A longer implementation could still reduce reviewer effort. A faster draft could create more production risk.

Report task counts, the spread of completion times, review effort, and quality outcomes. Include failed or abandoned attempts; deleting them makes a workflow look better than it is.

For a small personal experiment, I would treat the result as a local decision aid, not a publishable universal productivity claim. If assignment was not randomized, describe the comparison as observational and be explicit about what else might explain it.

## Use the result to change one thing

The point is not to win an argument about AI. It is to decide where the tool belongs.

Maybe the next change is better repository context. Maybe it is a smaller agent task, a stricter acceptance test, or no agent at all for a particular class of work.

Pick one change, run another bounded comparison, and keep the measurement cheap enough to repeat.

Feeling productive is useful feedback. I just do not want it to be the only evidence.
