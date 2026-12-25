---
order: 320
title: Customer Health Score
org: Treez
kind: work
group: data
summary: A Domo dashboard that asked two questions. What is a customer worth, and how is it doing?
hint: find out why one is at risk
role: Built the datasets and dashboard, set the weights with the customer success director
roleShort: Built the datasets + dashboard
stack: [Domo, SQL, Salesforce, Google Sheets]
years: '2022–2024'
highlights:
  - value: A blind spot
    label: found by checking customers we had lost
    lead: found by checking customers we had lost
  - value: Adopted
    label: in the team's risk guide and new-hire training
    lead: in the team's risk guide
  - value: 4 parts
    label: "red flags, sales, product use and surveys, in one score"
  - value: Automatic tiers
    label: for customers who were ranked by hand before
demo: customer-health-score
demoSize: full
demoCaption: >-
  Follow the At Risk label back to the sales behind it. All data is invented.
demoSummary: >-
  A reconstruction. No picture of the dashboard survives, so the look comes from my other Domo pages. Moonmilk is
  worth about as much as Saltmarrow, but its sales fell in June. Its customer success manager last rated it in May,
  as No Risk. It scores 65, and drops below 50 only when a person flags it.
roles: [data-analytics, implementation]
arch:
  - Salesforce + Treez Pay
  - ARR and customer tier
  - Point-of-sale usage
  - Health score in Domo
  - Customer Health dashboard
---

## Why it matters

At Treez, what a customer paid, what it sold, and how its customer success manager rated it sat in separate systems. A big customer could be in trouble while its account page looked fine. I put it all in Domo.

## How it works

**The build:** The director of customer success asked for the score, named its signals, and set the tier lines. I turned the signals into four parts and built the datasets and the dashboard. We settled the weights together. ChatGPT helped with some of the SQL.

**The blind spot:** We checked customers we had already lost. If no manager had flagged a risk, the score stayed above 50. It needed a person to notice first. I have no proof that it predicted churn.
