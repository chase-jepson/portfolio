import type { Course } from '../types';

export const retail: Course = {
  id: 'retail-strategy',
  status: 'approved',
  title: 'Retail Strategy',
  sentence: 'The strategy elective. Menu engineering, loyalty economics, omnichannel, and the analytics behind it.',
  summary:
    'The strategy course for operators who want to build a category-defining store. Menu engineering goes deep on the Stars/Plowhorses/Puzzles/Dogs framework and the pricing psychology that drives attach rate.',
  lessonCount: 32,
  hours: 15.2,
  outcomes: [
    'Engineer a menu (pricing, format, attach paths) that materially lifts contribution per visit',
    'Build the analytics scaffolding (category, customer, pricing tests) that turns merchandising from instinct into discipline',
    'Architect the omnichannel customer experience from menu sync through delivery',
  ],
  chapters: [
    { title: 'Consultative Retail Foundations', lessonCount: 5, hasOpenLesson: false },
    { title: 'Menu Engineering', lessonCount: 4, hasOpenLesson: true },
    { title: 'Loyalty Economics', lessonCount: 4, hasOpenLesson: false },
    { title: 'Customer Strategy', lessonCount: 3, hasOpenLesson: false },
    { title: 'Brand and Marketing', lessonCount: 4, hasOpenLesson: false },
    { title: 'Analytics', lessonCount: 3, hasOpenLesson: false },
    { title: 'Ecommerce and Omnichannel', lessonCount: 4, hasOpenLesson: false },
    { title: 'Trends and Capstones', lessonCount: 5, hasOpenLesson: false },
  ],
  lesson: {
    title: 'Menu Engineering 101: Stars, Plowhorses, Puzzles, Dogs',
    summary:
      'How to grade every SKU on the menu by the margin-dollars it produces and the volume it moves, then act on each quadrant: protect the Stars, fix the Plowhorses, promote the Puzzles, and cut the Dogs before they starve the floor.',
    minutesInFull: 29,
    video: { file: 'retail', section: 'The four quadrants', position: 'Section 3 of 13', seconds: 125 },
    takeaways: [
      'Plot every SKU on contribution margin dollars and share of mix; every SKU lands in exactly one quadrant.',
      'Stars: protect placement and inventory, never reprice down, review COGS creep monthly.',
      'Plowhorses: reposition format (singles into multi-packs), test small price lifts, avoid reactive markdowns.',
      'Puzzles: budtender pitch, digital menu top placement, weekly drop cadence beat any pricing move.',
      'Dogs: run Keep-Reduce-Discontinue honestly; perpetual clearance is not a strategy.',
    ],
    workbook: [
      {
        kind: 'ticks',
        prompt: 'Which quadrant moves have you actually executed in the last 90 days?',
        options: [
          'Protected a Star from reactive discount',
          'Repositioned a Plowhorse into a multi-pack or bundle',
          'Tested a small price lift on a Plowhorse',
          'Pitched a Puzzle from the budtender script',
          'Cut a Dog from the menu',
          'Have not done this yet.',
        ],
      },
      {
        kind: 'text',
        prompt:
          'Pick one Puzzle SKU (high margin, low share of mix). Lay out the 30-day plan to move it: budtender pitch script, digital menu placement, weekly drop cadence, and the signal that tells you to give up and cut it.',
      },
    ],
    quiz: [
      {
        question:
          'An $8 single 1g pre-roll with a $4 COGS sells 1,400 units a month, the highest volume in the pre-roll category, but contributes only $4 of gross margin per unit. Which quadrant fits best?',
        options: [
          'Star, because of the volume',
          'Puzzle, because margin percent is 50%',
          'Plowhorse, because volume is high but contribution dollars are low',
          'Dog, because the dollar margin is small',
        ],
        correctIndex: 2,
        explanation:
          'Plowhorses are high-volume, low-contribution-dollar SKUs. A $4 contribution is well below any meaningful per-unit Star threshold, but 1,400 units a month is clear Plowhorse volume.',
      },
      {
        question:
          'A 1g craft rosin jar retails at $80 with $32 COGS and sells just 40 units a month out of a 12-SKU concentrates menu that moves 1,200 concentrate units monthly. Which quadrant and which move fit best?',
        options: [
          'Puzzle; push budtender pitch, digital feature, and weekly drop cadence',
          'Plowhorse; raise price by $2',
          'Star; protect placement',
          'Dog; discontinue at next review',
        ],
        correctIndex: 0,
        explanation:
          'Contribution is $48 per unit (60%) so profitability is high. Share of mix is 3.3%, below the average 1/12 = 8.3% baseline. That is a Puzzle, and the move is exposure: budtender enablement, digital placement, ritualized drops.',
      },
      {
        question:
          'An edible SKU has sold 6 units per month for the last four months on a 28-SKU edible menu that moves 900 units monthly. Contribution is $4 per unit; category average is $11. What does the matrix say to do?',
        options: [
          'Star it with a promo push',
          'Classify as Dog and run Keep-Reduce-Discontinue; most likely Discontinue',
          'Reprice up aggressively to increase contribution',
          'Add to the Featured slot for three months',
        ],
        correctIndex: 1,
        explanation:
          'Share is 0.67%, well below the 3.6% baseline. Contribution is below average. Sustained below-threshold volume and below-threshold margin is Dog territory; run SKU rationalization and most likely Discontinue.',
      },
      {
        question:
          'A buyer is tempted to run a $2 retail price cut on a $45 vape Star because a nearby competitor just priced the same SKU at $43. What is the correct move?',
        options: [
          'Match the competitor immediately to protect volume',
          'Ignore the competitor entirely; the matrix does not care about competitors',
          'Cut to $41 to win the price war',
          "Hold price and add differentiation (bundle, feature, pairing) rather than cutting the Star's contribution margin",
        ],
        correctIndex: 3,
        explanation:
          "Dropping $2 of contribution on a Star is the single costliest menu-engineering error. Differentiate (bundles, features, pairings) before repricing. A Star's price is working; the job is to protect it.",
      },
      {
        question: 'Why is perpetual clearance not considered a valid Dog-management strategy?',
        options: [
          'Clearance violates state compliance rules in every market',
          'A rolling discount trains the deal-seeker segment to ignore the regular-price menu and quietly erodes margin across adjacent SKUs',
          'Clearance cannot be applied at SKU level in most POS systems',
          'Clearance increases COGS for the retailer',
        ],
        correctIndex: 1,
        explanation:
          'Clearance is a one-time inventory exit tool. Run perpetually, it trains a deal-seeker customer posture that drags down full-price conversion on the SKUs next to the clearance SKU.',
      },
    ],
  },
};
