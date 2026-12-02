---
title: More Agents, More Coordination
description: Parallel agents can shorten independent work, but they also create handoffs, integration work, and competing assumptions. A practical way to decide when the extra coordination is worth it.
pubDate: 2027-01-04
tags:
  - ai
  - agents
  - engineering
  - developer-workflow
  - orchestration
draft: false
---

If one agent can inspect a codebase, why not have five inspect it at once?

Sometimes that is exactly the right move. Independent reviews, separate research questions, and isolated test runs can proceed in parallel without waiting for each other.

But five agents do not automatically make one coherent engineering effort. Somebody still has to define the boundaries, reconcile findings, integrate changes, and verify the result.

The extra workers do not remove that work. They can make it more important.

## Parallelism helps when the tasks are actually independent

During the design review of this site, two independent assessments looked at the same interface. One concentrated on the experience and hierarchy. The other investigated implementation details and browser behavior.

That was a useful division because neither needed to edit the site or wait for the other's answer. Their findings could be compared before deciding what to change.

That structure would have been much less safe if both had been rewriting the same navigation controller. Separate intentions do not make shared files independent.

Before splitting a task, I ask whether each worker can produce a useful result without knowing what the others are currently doing. If the answer is no, I probably have a sequence or a tightly coupled change, not a parallel opportunity.

## The bottleneck moves to the handoffs

A worker can finish its assignment while leaving the overall task blocked.

Imagine three agents building a feature: one changes an API response, one writes the client, and one adds tests. If the response shape is still being decided, the client and tests are implementing guesses.

The fast-looking version starts all three immediately. The safer version agrees on the contract first, then delegates against that contract. If the contract changes, someone explicitly updates the affected work.

This is ordinary software coordination. Agents make it cheap to create more simultaneous activity, which makes it easier to skip the coordination that activity requires.

## Every delegation needs a usable interface

I want a task brief to answer five questions:

1. What exact question or change does this worker own?
2. Which repository snapshot and context should it use?
3. Can it edit, and which files or interfaces are in scope?
4. What evidence must it return?
5. What should it do when it encounters a dependency or contradiction?

For a read-only reviewer, that might mean findings with reproduction steps and severity, with no source edits. For a writer, it might mean ownership of an isolated module against an agreed interface, plus tests and unresolved assumptions.

“Explore the backend” is not a handoff contract. “Trace how eligibility is checked before sending an alert; return the call path and any bypass with evidence” is.

The second brief produces something another person can use without repeating the investigation.

## Separate workspaces do not resolve conflicting designs

When multiple workers need to change code, isolated branches or worktrees prevent them from overwriting each other's files. They do not guarantee their changes make sense together.

Two branches can merge cleanly while disagreeing about authorization, error handling, or the meaning of a field. A test suite written against one assumption can validate the wrong behavior after integration.

Keep one clear owner for the integrated result. Bring changes together in an intentional order, inspect the combined diff, and run checks against the combination, not just each branch in isolation.

If two tasks keep touching the same boundary, reconsider the split. Giving that boundary to one worker may be simpler than repeatedly merging competing edits.

## More output is not the same as more evidence

Parallel reviewers can repeat each other. Parallel researchers can cite the same source. Several confident answers can inherit the same missing business rule.

The [second-review experiment](/blog/does-a-second-ai-reviewer-help/) is about measuring that distinction: count additional confirmed findings and human triage effort, not the number of comments produced.

The same principle applies to implementation. Track the time spent specifying, waiting, integrating, reviewing, and fixing the combined result. If the final integration takes longer than the parallel work saved, the worker count was not the useful optimization.

Keep task state explicit: assigned, blocked, ready for review, integrated, verified. A worker saying “done” should not silently move the parent task through all of those states.

## Start with the smallest useful split

My default would be one implementation owner, with a narrowly scoped reviewer or investigator when there is a real independent question to answer.

Add workers when the boundaries are stable and their outputs can be evaluated. Do not add them just because the harness has a parallel option.

For tightly coupled changes, sequential work may be faster and easier to trust. For independent analysis, parallel work can be excellent. The distinction is the shape of the task, not the ambition of the tooling.

The useful goal is not to keep every agent busy. It is to deliver one result whose behavior somebody understands.
