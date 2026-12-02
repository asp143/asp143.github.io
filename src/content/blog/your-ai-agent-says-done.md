---
title: Your AI Agent Says Done. What Does That Mean?
description: A passing build, a working feature, and a delivered change are different finish lines. A completion contract for AI-assisted work, tested against my portfolio.
pubDate: 2026-12-07
tags:
  - ai
  - agents
  - engineering
  - developer-workflow
  - craft
draft: false
---

My portfolio has a retro desktop interface. Windows, a taskbar, folder shortcuts, a draggable sticky note. During a recent AI-assisted design pass, the build passed, the tests passed, and the site still had a problem: the sticky note disappeared on shorter desktop screens.

The note had not been deleted. A CSS rule hid it below a viewport-height threshold. At 1280×720, something I considered part of the site's personality was gone.

A compiler cannot tell you whether that is a bug. Neither can a test suite that never asks whether the note should be there.

That is the problem with “done.” It sounds like one state. In an agent workflow, it can mean several different things, and only some of them are useful to the person who asked for the work.

## There are several finish lines

An agent can finish editing before it finishes implementing. It can finish implementing before it finishes verifying. It can finish verifying before it delivers anything.

For the website, those were separate questions:

- Did the files change?
- Did navigation still work inside the desktop simulation?
- Did the contact form preserve a message after a failed submission?
- Did the page look right on the devices I would use?
- Was the change available on a preview I could actually open?
- Had the PR been merged?

A screenshot does not prove the form works. A mocked successful submission does not prove an email was delivered. A merged PR does not prove a deployment completed.

Each piece of evidence answers a particular question. Trouble starts when a status report treats one answer as proof of all the others.

## Checks are contracts with limited coverage

I do not want fewer automated checks. I want accurate claims about what they establish.

A build tells me the site can be produced. Unit tests tell me the tested functions satisfy their assertions. Browser tests can exercise navigation, focus, and error recovery. Looking at the rendered result can expose composition problems that no existing assertion mentions.

The sticky note needed a specific expectation: preserve the desktop identity, including its notes, at supported desktop sizes. Without that expectation, hiding a decoration could look like a reasonable layout adjustment.

This is why “make it better” is not a sufficient acceptance test. Better according to which constraints?

Anthropic describes a related failure in its work on [long-running agent harnesses](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents): agents could mark features complete after code changes and limited tests, even when the experience did not work end to end. Explicit feature requirements and browser verification helped. That is a useful engineering pattern, not a guarantee that a browser-equipped agent catches everything.

## Write the completion contract first

A completion contract does not need to become a specification document. A few observable conditions are enough to change the task.

For a portfolio refinement, mine would look like this:

```text
Preserve:
- Full desktop/window simulation.
- Existing factual content and recognizable visual identity.

Verify:
- Internal navigation never creates a desktop inside a desktop.
- Mobile controls either work or are absent.
- Failed contact submissions preserve the entered message.
- Desktop notes remain visible at supported desktop sizes.

Deliver:
- A reachable preview and the exact URL.
- Test results with untested behavior called out.
- PR/deployment status, not just a statement that code is ready.
```

The useful part is not the formatting. It is that each line can fail independently.

“Preserve the draft” becomes a failed-response test. “Reachable preview” becomes a request from the relevant network. “Keep the notes” becomes a rendered check at more than one screen height.

## Completion reports should carry evidence

A useful handoff separates what changed, what was checked, and what remains unknown.

“Contact flow passed with mocked success and failure responses; real email delivery was not tested” is better than “contact works.” It tells the next person exactly where confidence stops.

The same applies to delivery. If Git is broken, say that the PR is blocked. If CI is running, say it is running. Do not round an intended next step up to a completed action.

I wrote about [owning AI-generated review comments](/blog/i-was-a-meat-proxy/) before. Completion claims deserve the same ownership. If I cannot explain what “done” includes, I should not forward the word.

Before accepting it, I now want four answers: what changed, what evidence supports it, what was not checked, and where the result can be used.

That is a finish line someone else can verify.
