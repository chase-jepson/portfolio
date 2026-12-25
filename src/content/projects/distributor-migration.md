---
order: 410
homeOrder: 7
title: Distributor Migration Service
org: Treez
kind: work
group: development
summary: One file loads suppliers into many stores. I took it from request to production in nine days.
hint: fix five cells
role: Designed and shipped it, directing the AI agents that wrote the code
roleShort: Designed + shipped it. AI agents wrote the code
stack: [Claude, Codex, CSV + Excel]
years: '2026'
highlights:
  - value: 9 days
    label: from request to production
    lead: from request to production
  - value: In real use
    label: it has handled real customer migrations
    lead: ''
  - value: One file
    label: a separate plan for each store
  - value: 2 rounds
    label: of review by an engineer
demo: distributor-migration
demoSize: full
demoCaption: >-
  Load one file into four invented stores, then reload the page halfway through.
demoSummary: >-
  Three steps: Setup, Review and Import. One file with 25 suppliers goes to four stores. Five cells
  are wrong on purpose, and one store lacks a payment term. Then every store gets its own plan. The
  import runs faster than the real one. It goes on after a reload. Edit a planned supplier, and that
  store stops until you approve again. I rebuilt the original screens. All data is invented.
roles: [ai-devtools, implementation]
arch:
  - One file
  - A check of every cell
  - A plan for each store
  - Approve the plans
  - Write, then read back
---

## Why it matters

Every store keeps its own supplier list, and a support engineer used to load them one store at a time. I designed a tool for it and directed the AI agents that wrote the code.

## How it works

**Every store gets its own plan.** A blank cell means leave it alone. If two records could match, that store stops, because the tool never guesses.

**You can interrupt it.** In production, reopen the browser and the import goes on. Here, reload the same tab. If a planned supplier changes meanwhile, that store stops.

**With help:** Claude and Codex wrote the code. An engineer reviewed it and caught a serious problem: a long import could undo somebody else's edit. The support engineer who used to do this work tested it.
