---
order: 440
title: Product Recommendation Engine
heading: "Product Recom­mendation Engine"
org: Treez
kind: work
group: development
status: prototype
summary: A working prototype of suggestions for the register. Fixed rules decide, and sometimes they suggest nothing.
hint: turn the guardrails off
role: Designed + directed. AI agents wrote the code
stack: [Chrome extension, Node.js, AI agents]
years: '2026'
highlights:
  - countTo: 6
    label: kinds of suggestions
  - value: Fixed rules
    label: decide every card
  - value: No filler
    label: an empty lane stays empty
  - value: Paused
    label: no store used it, sales never measured
demo: recommendation-prototype
demoSize: full
demoCaption: >-
  Turn the guardrails off for Jordan, an invented shopper.
demoSummary: >-
  A register: a cart and a board, one card per kind of suggestion. Sam's flower fills all six.
  Jordan, who only buys a tincture and a balm, gets two, and the rest stay empty on purpose. Turn
  the guardrails off, and Jordan is offered a vape, though Jordan has never vaped. Tap any product
  to ask why it isn't there. The rules are mine. The products and shoppers are invented.
roles: [ai-devtools, cannabis-retail]
arch:
  - A sale opens
  - Read once
  - Shopper profile
  - Six lanes
  - One card per lane
---

## Why it matters

A good budtender remembers you. They know you've never vaped, and which battery you own. Nobody can remember that for every shopper, so I designed a prototype that can.

## How it works

**The hard part was staying quiet.** Fixed rules check what a shopper already knows before anything gets ranked. If the system can't explain a card, it doesn't show one.

**One pair came from me:** a pre-roll with flower. The data didn't show it, so the card says “pairs well”, never “often bought together”.

**Where it stands:** paused after the final demo. No store used it, and sales were never measured.

**With help:** my manager suggested the widget. AI agents wrote the code. Engineers started their own design from my prototype.
