---
order: 230
title: How I Built a Migration System
org: Treez
kind: work
group: implementation
summary: I built a template, extended a colleague’s query, directed AI agents on a migration service, trained a specialist.
hint: trace a drink in a 185-step template
role: Designed the template, rules and training. Ran every Catalog migration. Directed the service’s AI agents
roleShort: Designed the template + training
stack: [Parabola, Snowflake SQL, Google Sheets, AI agents]
years: 2021–2026
highlights:
  - countTo: 185
    label: steps in my inventory template, in 25 cards
  - countTo: 240
    format: '{n}+'
    label: customers I personally migrated to the new Catalog
    lead: customers I personally migrated
  - value: 100%
    label: of checklists opened by the specialist I trained, April–July 2025
    lead: of checklists opened by the specialist I trained
  - value: '0'
    label: customers migrated through the new service, now in production
demo: migration-timeline
demoSize: full
demoCaption: My real template, rebuilt from a capture. The drink is invented. Follow it.
demoSummary: >-
  A map of my template, with all 185 steps in 25 cards. An invented seltzer passes a join, shared rules, a second person’s check,
  and an error log, then leaves as two files. Four exercises follow: a clearance discount that would spread, a launch checklist, a
  query that loses two products, and a rule that sorts the next file. I renamed the source cards. The guide and notes are new.
roles: [implementation, data-analytics, cannabis-retail]
arch:
  - Two exports
  - Shared rules
  - The store’s own rules
  - A second person
  - Product and inventory files
---

## Why it matters

One system says a drink is 48 fluid ounces. The next needs 8 milligrams of THC. I used to run those moves myself. Then I made them teachable.

**Try:** [second review](/work/migration-timeline/?open=second-review#demo), [clearance](/work/migration-timeline/?open=clearance#demo), [launch night](/work/migration-timeline/?open=launch-night#demo), [lost products](/work/migration-timeline/?open=lost-products#demo), [a rule](/work/migration-timeline/?open=teach-a-rule#demo).

## How it works

**Template:** I turned the team’s one-off Parabola flows into one template. But each store got its own copy, so fixes didn’t spread.

**Query:** A colleague wrote the first SQL query, using my tables. I extended it and ran every Catalog migration myself.

**[Service](/work/migration-rules/):** AI agents wrote it, and I directed them. Platform engineers built and approved the first infrastructure. It’s in production. No customer has migrated through it yet.

**Handoff:** I trained a specialist. By spring 2025, every new migration from another system was assigned to them.
