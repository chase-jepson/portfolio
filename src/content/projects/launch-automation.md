---
order: 260
title: Implementation Automation
searchTitle: Rocketlane automation
org: Treez
kind: work
group: implementation
summary: One form told every team. I connected Rocketlane, Salesforce, Jira and Slack behind a store launch.
hint: break it
role: Built the automations, chose the project tool
stack: [Zapier, Salesforce Flow, Jira, Slack, Rocketlane, ChatGPT]
years: 2022–2025
highlights:
  - value: Still in use
    label: for store requests, as of 2026
    lead: for store requests
  - value: 1 form
    label: becomes a ticket, a post and an answer
    lead: becomes a ticket, a post and an answer
  - value: 1 word
    label: "was missing, so “Done” failed"
  - value: Rocketlane
    label: the project tool I chose and launched
demo: launch-automation
demoSize: full
demoCaption: >-
  Move an invented store's launch date, then break the automation and find out why.
demoSummary: >-
  One form in Salesforce becomes a ticket in Jira and a post in Slack, and the answer comes back by
  itself. You move a launch date, and four tools follow. Then you finish a ticket and nothing
  happens. No screen shows an error. You find the missing word, add it, and the update goes through.
  The stores and people are invented. Some windows are rebuilt from my notes.
roles: [implementation, ai-devtools]
arch:
  - Form in Salesforce
  - Zapier
  - Jira ticket
  - Slack post with the link
  - Status back in Salesforce
---

## Why it matters

Opening a store took several teams, each in its own tool. People typed the same details twice, then asked each other for updates. I connected the tools, so one form in [Weedy](/work/weedy/), my Salesforce assistant, told everyone.

## How it works

**What broke:** one word. Jira sent "Done", and Salesforce didn't have it on the list, so it turned the update down. Every screen looked fine. The only clue was an error email. Next time, I'd send a test ticket through every status first.

**Today:** store requests still use the form. The migration and calendar automations are off.

**With help:** my manager outlined the form. DevOps did the work behind every request. Rocketlane helped connect its tool. Teammates have rebuilt the form since.
