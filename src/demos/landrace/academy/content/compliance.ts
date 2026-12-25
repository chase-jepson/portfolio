import type { Course } from '../types';

export const compliance: Course = {
  id: 'compliance-mastery',
  status: 'approved',
  title: 'Compliance Mastery',
  sentence:
    'The compliance-officer-level elective. Regulatory architecture, Metrc operations, lab and labeling, floor-level enforcement, security, delivery, and the full audit-survival playbook.',
  summary:
    'The deepest compliance course in the catalog, built for compliance managers, store managers who own compliance, and operators who treat audit posture as a core operational discipline. The lab arc covers COA reading at scientist depth, testing standards and failure remediation, labeling compliance by state, and the full recall response playbook.',
  lessonCount: 26,
  hours: 11.4,
  outcomes: [
    'Operate Metrc with audit-grade discipline and reconcile variance before it becomes a finding',
    'Read any COA at lab-scientist depth and execute the full recall response playbook',
    'Survive a state audit cold by maintaining the SOP, training, and documentation set every inspector asks for',
  ],
  chapters: [
    { title: 'Regulatory Landscape', lessonCount: 4, hasOpenLesson: false },
    { title: 'Metrc Operations', lessonCount: 4, hasOpenLesson: false },
    { title: 'Lab and Labeling', lessonCount: 4, hasOpenLesson: true },
    { title: 'Floor Compliance', lessonCount: 3, hasOpenLesson: false },
    { title: 'Physical Compliance', lessonCount: 3, hasOpenLesson: false },
    { title: 'Delivery and Ecommerce', lessonCount: 2, hasOpenLesson: false },
    { title: 'Audit Survival', lessonCount: 4, hasOpenLesson: false },
    { title: 'Practice and Capstone', lessonCount: 2, hasOpenLesson: false },
  ],
  lesson: {
    title: 'Reading a COA Like a Lab Scientist',
    summary:
      'How to read a COA with the rigor of a lab scientist, including potency math, pesticide red flags, and the handful of common COA tricks vendors use to obscure quality issues.',
    minutesInFull: 21,
    video: {
      file: 'compliance',
      section: 'The potency math every buyer runs in their head',
      position: 'Section 3 of 12',
      seconds: 103,
    },
    takeaways: [
      'Total THC = (THCa x 0.877) + Delta-9-THC; run this math on every COA.',
      'Every COA is batch-specific; batch number on the jar must match the COA.',
      'As a rule of thumb, total terpenes under 1% on flower are a reason to check freshness and quality.',
      'As a rule of thumb, CBN above 1% is a reason to look more closely at product age before setting a price.',
      'Pass means below action level, not absent; near-misses are patterns to track.',
    ],
    workbook: [
      {
        kind: 'ticks',
        prompt: 'Which COA verification disciplines does your receiving process enforce?',
        options: [
          'Batch number on jar matches COA',
          'Total THC computed from THCa x 0.877 + delta-9',
          'Check freshness if total terpenes are under 1% on flower (rule of thumb)',
          'Review product age if CBN is above 1% (rule of thumb)',
          'Pesticide pass/fail at action level (not absent)',
          'COA date matches batch production date',
          'Have not standardized',
        ],
      },
      {
        kind: 'text',
        prompt:
          'Pick one vendor whose COAs you have been quietly uneasy about. Describe what is off (lab, format, claim consistency) and what your next conversation with them looks like.',
        helper: "Name the date you will do it. Without a date, it doesn't exist.",
      },
    ],
    quiz: [
      {
        question: 'A flower COA shows THCa 24.0% and Delta-9-THC 0.8%. What is Total THC?',
        options: ['24.8%', '21.85%', '22.96%', '26.1%'],
        correctIndex: 1,
        explanation:
          'Total THC = (24.0 x 0.877) + 0.8 = 21.05 + 0.8 = 21.85%. The classic error is 24.8% (naive sum without the 0.877 factor) or forgetting to add Delta-9-THC at all.',
      },
      {
        question: 'Why is the factor 0.877 used in the Total THC formula?',
        options: [
          'It accounts for evaporation loss during lab testing',
          'It is a safety margin required by state regulators',
          'It is the molecular-weight ratio of THC to THCa, reflecting the mass lost as CO2 during decarboxylation',
          'It converts milligrams to percentage',
        ],
        correctIndex: 2,
        explanation:
          'THCa loses a CO2 group when heated and becomes THC. The molecular weight of THC (314.47) divided by THCa (358.48) equals 0.877, so roughly 12.3% of the mass is lost during decarbing.',
      },
      {
        question:
          'A distributor shows you a COA dated six months ago for a fresh delivery. The batch number on the jar does not appear on the COA. What is the correct response?',
        options: [
          'Reject or quarantine the delivery until a COA matching the current batch number is produced',
          'Accept if the product looks fresh and the distributor vouches for it',
          'Accept the delivery; the COA is recent enough',
          'Run the Total THC math and accept if it passes',
        ],
        correctIndex: 0,
        explanation:
          'Every COA is batch-specific. An unmatched batch number means there is no valid compliance proof for that product. The only correct move is to refuse the delivery until a current-batch COA is produced.',
      },
      {
        question: 'Which cannabinoid number on a flower COA is the most useful single indicator that the product is aging?',
        options: ['CBG', 'THCV', 'CBC', 'CBN'],
        correctIndex: 3,
        explanation:
          'CBN is a degradation product of THC (oxidation and heat convert THC to CBN over time). Use the 1% figure as a rule of thumb when assessing age. It does not establish a product’s age on its own.',
      },
      {
        question: 'A COA reports Total THC as 26.5% but shows THCa 22.0% and Delta-9-THC 0.8%. What should you do?',
        options: [
          'Accept the reported Total THC; the lab calculation is authoritative',
          'Run the math yourself ((22.0 x 0.877) + 0.8 = 20.1%), flag the discrepancy, and do not put the product on the shelf until the lab issues a corrected COA',
          'Split the difference and list the product at the average of the two numbers',
          'Assume the THCa number is wrong and use the reported Total THC',
        ],
        correctIndex: 1,
        explanation:
          'A reported Total THC that does not reconcile with its own acid and neutral components is either a lab error or outright fraud. The correct Total THC here is 20.1%, not 26.5%. Flag the discrepancy and do not accept the product at the reported number.',
      },
    ],
  },
};
