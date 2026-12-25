---
order: 4
homeOrder: 3
title: Corc the Cyborg
org: Personal
kind: project
summary: A native Mac control room for running many Claude and Codex agents at once.
hint: see a handoff
role: Designed + built
stack: [Swift, SwiftUI, AppKit]
years: '2026'
links:
  github: https://github.com/chase-jepson/corc-the-cyborg-app
highlights:
  - value: Claude + Codex
    label: agents in one grid
  - value: Works today
    label: Claude session rotation
  - value: In use
    label: in my own work today
    lead: in my own work today
  - value: 3 problems
    label: context, messages, limits
demo: corc
demoSize: tall
demoCaption: >-
  Rotate a session in this scripted version, or ask Corc a question.
demoSummary: >-
  Two Claude panes and two Codex panes run side by side, each with a usage meter. One Claude pane
  nears its limit, asks first, then hands over to a fresh session. The tasks are scripted and
  invented. On a larger screen, minimize the window and move Corc, a small toad. Ask it one of four
  ready-made questions. On a phone, the demo follows one Claude pane.
status: in-progress
roles: [ai-devtools]
arch:
  - Claude + Codex terminals
  - Agent signals
  - Rotation, messages, usage
  - SwiftUI + AppKit window
---

## Why it matters

Running several AI agents breaks in three ways. A session runs out of context, agents can't talk to each other, or a usage limit stops everything. Corc takes on all three in one window.

## How it works

**Fresh start, same thread:** before a Claude session fills up, Corc asks. I say yes, and a new session takes over with a handoff.

**Agents that talk:** Claude agents on the same project can message each other.

**Still in progress:** the code is public, but there is no download yet. Rotation and messages for Codex stay off by default while I test them.

**Where it came from:** [Use AI](/work/use-ai/), a widget I built in less than a day. I use Corc in its place today.
