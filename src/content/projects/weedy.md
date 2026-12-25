---
order: 250
homeOrder: 4
title: Weedy
searchTitle: Weedy, a Salesforce assistant
org: Treez
kind: work
group: implementation
summary: A Salesforce assistant with a personality. The team said what happened, and it did the paperwork.
hint: say High
role: Designed + built
stack: [Salesforce Flow, formulas, validation rules]
years: 2022–2024
highlights:
  - value: All 404
    label: store launches in 2023 and 2024
    lead: store launches
  - value: 5 answers
    label: become 7 updates and an email
  - countTo: 32
    label: screens, and they all work here
  - value: 2.5 years
    label: in use, until June 2025
    lead: in use
demo: weedy
demoSize: full
demoCaption: >-
  Tell Weedy about an invented kickoff call and watch the page behind it change.
demoSummary: >-
  A Salesforce page with a small panel. A cartoon leaf says "High, I'm Weedy!" Pick a job,
  find the store and answer five boxes. Weedy moves the case, logs the note and sends the email, and
  the page behind it lights up. A switch shows the version for customer success managers. I rebuilt
  it from saved screens and guessed some messages. Everything in the cases is invented.
roles: [implementation, cannabis-retail]
arch:
  - Panel in the utility bar
  - Router (job, type, status)
  - Checks
  - Case, account, subscription
  - Email, log, reminder
---

## Why it matters

Getting our implementation team to keep Salesforce up to date was like pulling teeth. I couldn’t blame them. One kickoff call meant digging through dozens of fields. So I built Weedy. Answer five questions, and it does the rest.

## How it works

Weedy was one Salesforce Flow, on every page of our app. Pick a job, and it asked only what it needed.

**My favorite rule:** type over a status by hand, and a message sent you back to Weedy. That's partly why every store launch in 2023 and 2024 has work logged through it.

Two years on, a coworker wrote: "Weedy always brought a smile."

**With help:** teammates set the status steps, wrote emails with me and built some screens. The artwork is from the web.
