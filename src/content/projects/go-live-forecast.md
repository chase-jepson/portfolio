---
order: 310
homeOrder: 5
title: Go-Live Forecast
org: Treez
kind: work
group: data
summary: "A year-end forecast that didn't trust promised dates, and one line that showed how to reach the goal."
hint: close the gap
role: Designed + built both charts
stack: [Domo, MySQL, Salesforce, Google Sheets]
years: '2022–2023'
highlights:
  - value: Q2 2023
    label: business review that used the forecast
    lead: business review that used the forecast
  - value: Past launches
    label: set the forecast, not promised dates
    lead: set the forecast, not promised dates
  - value: 1 line
    label: shows every mix of signings that reaches the goal
  - value: '31'
    label: 'real launches it missed: no date yet'
demo: go-live-forecast
demoSize: full
demoCaption: >-
  Choose “Close the gap” and drag the dot to the line. Every number is invented.
demoSummary: >-
  Two charts I built in Domo, with invented stores. The first shows launches for the year against a
  goal of 100. Promised dates say the year ends at 63, and my forecast says 45.7. The second is one
  straight line: every point on it is a mix of new and existing shops that closes the gap. Then you
  see what the forecast missed.
roles: [data-analytics, implementation]
arch:
  - Salesforce cases
  - Domo SQL dataflow
  - Launch rate by shop type
  - Year-end forecast
  - Break-even line
---

## Why it matters

Everyone had a list of promised launch dates. I stopped trusting it and asked: of the stores like this one, how many ever launched? That turned a hopeful list into a forecast for our Q2 2023 business review.

## How it works

**The trick:** I couldn't find a way to chart an equation in Domo, so I [asked in its public forum](https://community-forums.domo.com/main/discussion/57462/possible-to-graph-a-linear-equation). Someone suggested a dataset full of points. I cut it to two rows, one for each end.

**What it missed:** at Treez, 31 launches came from stores with no date, and the forecast couldn't see them. I'd written up that gap the same week, with who should follow up.

**With help:** the first model came from planning with our director of customer success. I designed and built both charts.
