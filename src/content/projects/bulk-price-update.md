---
order: 140
homeOrder: 6
title: Bulk price update
org: Treez
kind: work
group: retail-product
summary: Retailers change every price from one file, and can undo it. My first idea was nothing like it.
hint: see what undo keeps
role: Two prototypes, spec, rules, testing. One engineer built it
roleShort: Specified, prototyped + tested
stack: [Lovable, CSV]
years: '2025–2026'
highlights:
  - value: Released
    label: to a first group of retailers, November 2026
    lead: to a first group of retailers
  - value: Two ideas
    label: came before the released page
  - value: Undo
    label: was in my spec from the start
  - value: Every price
    label: matched again after my test imports, undos and cleanup
    lead: matched again after my test imports
demo: bulk-price-update
demoSize: full
demoCaption: >-
  Change invented prices with one file. Then see what undo keeps.
demoSummary: >-
  First you check products, type a price and press Apply. Then the same job is a file. On the
  released page, 7 of 40 rows need attention. You fix the mistakes in a spreadsheet and import the
  file. The next day you undo it, and 3 prices stay, because something changed since. Every price is
  invented, and so is the undo limit.
roles: [cannabis-retail, implementation]
arch:
  - Price export
  - Spreadsheet
  - Row check
  - Import
  - Undo
---

## Why it matters

When a tax changes, a retailer with many stores changes many prices on the same day. Retailers used to send us a spreadsheet and wait. Now a first group does it themselves.

## How it works

**My first idea was wrong.** It was a screen: pick products, type a price, press Apply. The support engineer who ran the old process convinced us: a team can share a spreadsheet. So I started again with a file.

**Undo came back better.** I asked for every price to go back. The team left a price alone if it had changed since.

**With help:** I made the prototypes, wrote the spec and tested it with an AI agent. One engineer built it. Another product manager led it from May 2026.
