---
order: 2
title: Use AI
org: Personal
kind: project
summary: An always-on-top Mac widget for Claude and Codex usage.
hint: try the real interface
role: Designed + built
stack: [Go, Wails v2, plain HTML/CSS/JS]
years: '2026'
links:
  github: https://github.com/chase-jepson/use-ai-app
highlights:
  - value: Less than a day
    label: to build it
    lead: to build it
  - value: Inspired Corc
    label: the app I use in its place today
    lead: ''
  - value: Claude + Codex
    label: usage in one window
  - value: Any number
    label: of accounts
demo: use-ai
demoSize: tall
demoCaption: >-
  Try the real Use AI interface on invented accounts, and set off a 90% alert.
demoSummary: >-
  Three cards: Claude Personal on Max (5x), Claude Work on Pro, and Codex Side projects on Plus.
  Each card shows a session window and a weekly window, with reset countdowns that tick. Settings
  changes the theme and which rows show. The accounts are invented. The menu bar icon, macOS alerts,
  the ⌘ shortcuts and scheduled pings exist only in the Mac app.
roles: [ai-devtools]
arch:
  - Keychain + Codex auth.json
  - Go backend
  - Claude + Codex usage APIs
  - Wails bindings
  - HTML/JS cards
---

## Why it matters

I built Use AI in less than a day to track my Claude and Codex usage. That little Mac widget inspired [Corc](/work/corc/), which I use in its place today.

## How it works

**Every plan in one window:** personal and work, Claude and Codex. It warns me at 75% and 90%.

**My favorite trick:** it starts sessions early, so the 5-hour clock resets when my workday needs it.

**Hands off my logins:** it only reads the Claude login from the Mac's Keychain, so it can never log me out.

**The public code** is a newer version. It reads no login itself, and it leaves out the early starts.
