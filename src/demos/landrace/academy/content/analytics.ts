import type { Course } from '../types';

export const analytics: Course = {
  id: 'operational-analytics',
  status: 'approved',
  title: 'Operational Analytics',
  sentence: 'The analytics elective for operators who run the store from the numbers, not the gut.',
  summary:
    'Most cannabis operators read KPI files and buy a platform, then stall before any of it turns into decisions. This course builds the operating system underneath the dashboards.',
  lessonCount: 57,
  hours: 21.6,
  outcomes: [
    "Map any cannabis dispensary's analytics work to the four-layer dashboard architecture (operational, tactical, strategic, governance) and the five-tier KPI hierarchy, with every metric routed to one named owner and one decision context.",
    'Build operational, tactical, strategic, and governance dashboards from decision-first principles, with a documented owner and a documented next-action per chart.',
    'Run the layered analytics cadence (daily floor walk, weekly KPI standup, monthly P&L review, quarterly portfolio scoreboard, annual strategy refresh) as one operating system with documentation, action logs, and follow-through tracked to proof-numbers.',
  ],
  chapters: [
    { title: 'Foundations: The Analytics Operating System', lessonCount: 6, hasOpenLesson: false },
    { title: 'Data Plumbing: Sources, Stack, and Identity', lessonCount: 6, hasOpenLesson: false },
    { title: 'Dashboards, KPIs, and Reports', lessonCount: 9, hasOpenLesson: true },
    { title: 'The Operating Cadence', lessonCount: 7, hasOpenLesson: false },
    { title: 'Buyer-Side Analytical Methods: Category, Customer, Pricing, Vendor', lessonCount: 13, hasOpenLesson: false },
    {
      title: 'Manager-Side Analytical Methods: Floor, Marketing, Compliance, Finance, Forecasting',
      lessonCount: 12,
      hasOpenLesson: false,
    },
    { title: 'Governance and Capstone', lessonCount: 4, hasOpenLesson: false },
  ],
  lesson: {
    title: 'Decision-First Dashboard Design',
    summary:
      'Every chart on every cannabis dashboard exists to inform one named decision and trigger one named action, or it gets cut.',
    minutesInFull: 18,
    video: { file: 'analytics', section: 'The two-question gate', position: 'Section 2 of 7', seconds: 141 },
    takeaways: [
      'Every chart carries a written one-line decision-and-action subtitle; if the designer cannot write it in under 30 seconds, the chart gets cut at the next quarterly pruning.',
      'Map every chart to one of four decision contexts (morning standup, weekly KPI standup, monthly P&L review, quarterly portfolio review); a chart with no recurring meeting that consumes it is a chart that does not exist.',
      'Retire any dashboard whose paired recurring meeting is canceled and not rescheduled within 30 days; the dashboard-without-a-meeting is the design-time precursor to dashboard sprawl.',
    ],
    workbook: [
      {
        kind: 'scale',
        prompt:
          'How disciplined is your team about running the two-question gate before adding any new chart to the dashboard?',
        low: 'no gate; charts get added whenever someone asks',
        high: 'every new chart carries a written one-line decision-and-action subtitle and a named owner before it ships',
      },
      {
        kind: 'text',
        prompt:
          "Pick the single most-glanced chart on your current executive dashboard. Ask the analytics owner (CFO, BI lead, or analyst) to write its one-line decision-and-action subtitle in the format 'Decision: X. Action: when this metric crosses Y, [named owner] does Z within [timeline].' If they cannot write it in under 30 seconds, flag it for the next quarterly pruning. If they cannot provide the subtitle, this is your audit finding.",
        helper:
          "Example: 'Decision: Monday KPI standup priority. Action: when discount stack crosses 23% for two consecutive weeks, Maria (lead Buyer) opens vendor-funded-promotion shift conversations with the top three discount vendors within 14 days.'",
      },
    ],
    quiz: [
      {
        question:
          'Which of the following is a properly-written one-line subtitle for a discount-stack-percent-of-revenue chart on the tactical dashboard?',
        options: [
          "'Tracks discount stack as a percent of revenue over time'",
          "'Helps the Buyer monitor promotional health'",
          "'Decision: Monday KPI standup priority. Action: when discount stack crosses 23% for two consecutive weeks, the Buyer opens a vendor-funded-promotion shift conversation with the top three discount-driving vendors within 14 days'",
          "'A canary metric for promotional discipline, useful for understanding the discount mix'",
        ],
        correctIndex: 2,
        explanation:
          'The subtitle has to name the decision (Monday KPI standup priority), the trigger (23% for two consecutive weeks), the owner (the Buyer), and the action with a timeline (vendor-funded-promotion shift within 14 days). The other options are descriptive labels with no decision attached, which is the failure mode the gate exists to prevent.',
      },
      {
        question:
          "A GM has a dashboard tile for 'employee-of-the-month engagement votes' that no one has clicked in 90 days. Why does the dashboard discipline say to cut it?",
        options: [
          'It fails the 30-second test: the designer cannot name the decision the chart informs or the action that triggers when the number moves, which means the chart decorates rather than drives',
          'Engagement votes are not a real KPI',
          'It belongs on a quarterly dashboard, not an operational one',
          'The data source is not auditable',
        ],
        correctIndex: 0,
        explanation:
          'The chart fails the decision-and-action gate. The chart could be on the correct layer (operational) and still earn no clicks because nobody acts on the number. The fix is the gate, not relocating the chart to a different surface.',
      },
      {
        question:
          'Why does the operating-cadence pairing rule say to retire any dashboard whose recurring meeting is canceled and not rescheduled within 30 days?',
        options: [
          'Cloud dashboard hosting is expensive',
          'A dashboard without a recurring meeting consuming it has no reader and therefore no decision context; it is the design-time precursor to dashboard sprawl',
          'Dashboard tools cannot run with stale data',
          'Compliance regulations require active surfaces only',
        ],
        correctIndex: 1,
        explanation:
          'The dashboard-to-meeting pairing is the operating-system-level decision-first check. If the meeting that consumes the surface is gone, the chart has no decision context. Cost is a real concern at scale but it is not the primary reason for the retirement rule.',
      },
      {
        question:
          "A chart on the strategic dashboard reads 'discount stack hit %'. The threshold and next-action are not documented. The metric moves from 18% to 25% over two weeks and nothing happens at the next monthly P&L review. The failure mode is most accurately:",
        options: [
          'Bad data quality on the discount-stack feed',
          'The chart color was too low-contrast',
          'The chart was on the wrong layer (it belongs on the operational dashboard)',
          'An undocumented decision-owner; no named human was accountable for the action when the metric crossed a threshold, so the move triggered no response',
        ],
        correctIndex: 3,
        explanation:
          'The failure is an undocumented decision-owner: the chart had no named human accountable for the next action, so when the metric crossed the threshold, nobody acted. The layer is right (discount-stack monitoring sits across tactical and strategic) but the chart was missing the owner field, which is the named pitfall in the lesson. Bad data quality is a separate failure family that would have shown up as a number that did not reflect reality.',
      },
      {
        question:
          "A Buyer wants to add a new chart that 'shows the assortment trend.' Asked for the decision-and-action subtitle, they say 'it helps me understand the business.' What does the rule say?",
        options: [
          'Approve it; understanding the business is a valid use case',
          'Approve it conditionally for one quarter, then re-evaluate',
          "Cut the chart at the next pruning unless the Buyer can complete 'when this metric crosses X, the operator does Y' in under 30 seconds; 'understanding the business' is not a decision",
          'Move it to a personal-use tab',
        ],
        correctIndex: 2,
        explanation:
          "The 30-second test is the hard discipline. 'Helps me understand the business' is the precise failure phrase the gate is built to catch. Approving conditionally or moving to a personal tab are escape hatches that produce the dashboard sprawl pattern the lesson is built to prevent.",
      },
    ],
  },
};
