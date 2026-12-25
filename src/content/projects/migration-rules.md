---
order: 420
title: Catalog Migration Service
org: Treez
kind: work
group: development
summary: "It asks when it isn't sure. Teach it one rule, and later files follow it too."
hint: teach it one rule
role: Product owner, directing AI agents
stack: [AI agents, Rules engine, CSV + Excel]
years: '2026'
highlights:
  - value: One rule
    label: moves a whole group, in later files too
  - value: A preview
    label: counts the matches and shows sample names
  - value: It asks
    label: about the rows it isn’t sure of
  - value: '0'
    label: customers migrated with it yet, though it’s in production
demo: migration-rules
demoSize: full
demoCaption: >-
  Write one rule for an invented store, and catch the mistake before you save.
demoSummary: >-
  A store sends 20 products, and the tool asks about four. Seven others are wrong, and nothing warns
  anyone. This store calls a pre-roll a "twig". A first rule matches six products, and one is a jar
  called Twiggy Lane. One more condition keeps it out, and five products move at once. In the next
  file, a plain twig arrives sorted. A dipped one needs another rule. Everything is invented.
roles: [ai-devtools, implementation, data-analytics]
arch:
  - Old system's export
  - Global rules
  - The retailer's rules
  - State rules
  - A person's edits
  - Ask, or import
---

## Why it matters

One store's "Buds" means jars. Another's means flower by the gram. Fix a row by hand, and the next file brings the mistake back. So I designed a tool that learns a store's own words.

## How it works

**Look before you save.** The preview counts a rule's matches and shows sample names, like Twiggy Lane: a jar, not a pre-roll.

**The worst mistakes are quiet:** a wrong category that looks fine. In offline tests, AI agents read a sample of the rows that nothing flagged.

**Where it stands:** it's in production. No customer has been migrated with it yet.

**With help:** I set the goal and the rules, tested the screens and approved each release. AI agents wrote the code. Platform engineers built the first infrastructure.
