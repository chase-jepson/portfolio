---
order: 130
title: Brand Cleanup and Verified Brands
org: Treez
kind: work
group: retail-product
summary: A store merges its duplicate brands. Then one button adds the logos and descriptions I checked by hand.
hint: merge six spellings
role: Specified the page, curated the list
stack: [Google Sheets, Snowflake, Photoshop, ChatGPT]
years: '2025–2026'
highlights:
  - value: No undo
    label: a wrong merge can’t be taken back
  - value: By hand
    label: I checked the list, partly built on contractors’ earlier work
  - value: Green rows
    label: name, website, states and description all checked
  - value: Blanks only
    label: a store’s own words always stay
demo: brand-cleanup
demoSize: full
demoCaption: >-
  A reconstruction with invented brands. Merge the six spellings, then load the logos.
demoSummary: >-
  A reconstruction of the Treez brand page and my working sheet, with an invented store, brands and
  logos. Merge six spellings of one brand, or let a slider group the lookalikes and see which
  companies it mixes up. Check the last brand on the verified list, then load it. A mistake in either
  step reaches the store. The slider and the rule comparison were added for this site.
roles: [cannabis-retail, data-analytics]
arch:
  - Merge duplicates
  - Verify the shared list
  - Load by state
  - Fill the blanks
---

## Why it matters

Brand names are typed by hand, so one brand becomes many records. Shoppers see it several times, and its sales split across rows. A wrong merge is worse: it puts one company's products under another's name.

## How it works

**Merge:** I specified a page where a store fixes its own brands, and a person picks every pair.

**Verify:** I checked the list by hand. Part of it builds on earlier work by contractors. ChatGPT drafted descriptions.

**Load:** My first ticket let the list replace a store's logo and website. An engineer asked about it, and I reversed it. It fills only blanks.

**Credits:** Engineers built both features, and one designed the Curated tab. Fewer cleanup tickets came in afterwards, but support requests fell in general too.
