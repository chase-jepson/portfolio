---
order: 1
title: Landrace Ops
org: Personal
kind: project
summary: A training academy and market scans for dispensary operators.
hint: take a lesson or scan
role: Solo founder + builder
stack: [Next.js, FastAPI, Supabase, Cloudflare]
years: '2026'
links:
  site: https://landraceops.com
  github: https://github.com/chase-jepson/landrace-ops-app
highlights:
  - countTo: 16
    label: academy courses
    lead: academy courses
  - countTo: 429
    label: lessons
  - value: Up to 10
    label: nearby dispensaries compared
    lead: nearby dispensaries compared
  - countTo: 8
    label: scoring dimensions
demo: landrace
demoSize: full
demoCaption: >-
  Take a short lesson, or scan an invented store against its neighbors.
demoSummary: >-
  Start in the academy: a short video, a workbook and a five-question quiz. Then switch to Market
  Scan and run one of five made-up dispensaries. The report ranks it against 10 invented competitors
  and lists what to improve. The lessons are abridged, and the scoring is simplified. It uses
  invented edit dates, which the live product can't see. On a phone, the report is a short summary.
roles: [cannabis-retail, data-analytics]
arch:
  - Uploaded or live menu
  - Next.js on Cloudflare
  - FastAPI on Railway
  - Scan worker
  - Supabase Postgres
  - Ranked report
---

## Why it matters

How do I train my staff well? How does my menu compare with the stores around me? Landrace Ops answers both. I've managed dispensary inventory and worked on the software stores run on, so I know both questions.

## How it works

**Operations Academy** came first: 16 courses and 429 lessons. Managers can require training and follow their team's progress.

**Market Scan** compares a menu with up to 10 nearby dispensaries, then says what to fix first. The live app no longer runs new scans, because the menu sites block automated visits.

**The hard part:** stores describe the same product differently. So a worker maps every product to one shared format before anything gets scored.

In this demo the stores are invented, the lessons are abridged and the scoring is simplified.
