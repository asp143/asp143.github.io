---
title: CLAUDE.md Is Becoming a Second Codebase
description: Repository instructions influence what an agent preserves, changes, and tests. Treat those instructions like maintained engineering artifacts, not a growing pile of reminders.
pubDate: 2026-12-21
tags:
  - ai
  - agents
  - engineering
  - documentation
  - developer-workflow
draft: false
---

In [a recent post](/blog/redundant-said-the-reviewer/), I described an AI reviewer that wanted to remove a paid-tier check. The code looked redundant because the business rule was missing from the context it had been given.

Part of the fix was to write the tier model into CLAUDE.md.

That solved a visibility problem. It also created a maintenance obligation. When the tier model changes, somebody now has to update the explanation the agent uses to reason about it.

The instruction file is not executable code, and it does not replace the implementation. But it can influence which implementation an agent writes. That makes it more consequential than a collection of helpful notes.

## Instructions can drift while the code stays correct

Consider a hypothetical billing repository. Its instruction file says:

```text
Only Pro accounts may receive payment alerts.
```

Later, the product adds a separate alerts entitlement. Existing Pro accounts keep access, while some accounts on another plan can buy it independently.

The implementation changes correctly. Tests pass. The old sentence remains.

An agent reading that instruction during a later refactor could “restore” a restriction that the product deliberately removed. The documentation is no longer merely incomplete. It is pointing toward a regression.

This is the inverse of the missing-context problem. Writing a rule down helps only while the rule remains a trustworthy description of the system.

## Separate facts, constraints, and preferences

These three statements do different jobs:

- The service reads alert eligibility from the entitlements module.
- Do not bypass eligibility checks on the send path.
- Prefer small functions when a split improves readability.

The first is a fact about the current design. The second is a behavioral constraint. The third is a preference requiring judgment.

If they all appear as equally absolute commands, the agent has to guess which one wins when they conflict. Humans reviewing the file face the same ambiguity.

I would keep a small structure: how to run the project, where important behavior lives, invariants that must survive changes, and conventions worth applying. Explain the reason for a dangerous boundary. Link to the authoritative implementation or decision rather than copying a large section of it.

An instruction to preserve subscription boundaries should help the agent find the entitlement rules, not become another independently maintained plan matrix.

## Review changes to instructions as behavior changes

A diff that changes “must validate” to “may validate” deserves scrutiny even if no application file moves.

For important instruction changes, ask:

- What real behavior is this instruction trying to protect?
- Where is the authoritative rule?
- Which directories or tasks should it apply to?
- How would we notice if following it produced the wrong change?
- What event would make this instruction obsolete?

Scope matters. A migration-specific warning should not become a permanent repository-wide prohibition. A local workaround should have a reason and a condition for removal.

Tool behavior matters too. CLAUDE.md, AGENTS.md, and other context files are not interchangeable standards with universal loading rules. Check which files your particular agent reads and how it resolves their scope. A correct instruction in a file the agent never loads protects nothing.

## Do not solve drift by adding more reminders

A context file can accumulate every mistake the team has ever seen. That feels safer until the file becomes a backlog of contradictory exceptions.

Each new reminder competes with the rest for attention. It may also duplicate a rule already enforced by a formatter, type checker, or test.

If a requirement can be checked deterministically, encode it there. Keep the instruction that tells the agent how to run the check and why it matters. A paragraph about preserving access control is useful; an automated test that fails when an unauthorized account receives an alert is stronger evidence.

Some constraints still need prose. Product intent, historical tradeoffs, and boundaries that are hard to infer from a diff belong somewhere discoverable. The goal is to avoid making prose the only enforcement mechanism.

## Maintenance belongs in the original change

When a PR changes an API, entitlement, build command, or deployment path, review the instructions that describe it in that same PR.

Periodically, choose a few critical claims and trace them back to reality. Does the documented command still run? Does the named module still own that decision? Has a temporary restriction become permanent by accident?

This is not a call for a documentation bureaucracy. It is a consequence of putting instructions on the path from intent to code.

Once an agent acts on a file, that file participates in engineering decisions. Give it an owner, review its changes, and delete what is no longer true.
