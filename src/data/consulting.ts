import { SERVICE_LIST, type ServiceId } from './services';

export interface Proof {
  slug: string;
  note: string;
}

export interface Question {
  question: string;
  answer: readonly string[];
  points?: readonly { term: string; text: string }[];
  link?: { href: string; text: string };
}

export interface Stop {
  company: string;
  part: string;
  text: string;
}

export interface ServicePage {
  slug: string;
  name: string;
  topic: string;
  inquiry: ServiceId;
  serviceType: string;
  title: string;
  description: string;
  h1: string;
  answer: string;
  deliverables: readonly string[];
  questions: readonly Question[];
  story?: readonly Stop[];
  credit: string;
  proof: readonly Proof[];
}

export interface Service extends ServicePage {
  problem: string;
}

export const CONSULTING = {
  title: 'Retail and software consulting',
  description:
    'Consultant for retailers and software companies, from cannabis retail. I help with stock, rollouts, data moves, product plans and custom tools.',
  h1: 'Retail and software consulting',
  answer:
    'I learned software implementation at Williston Financial Group. At ShowGrow, a cannabis dispensary, I managed inventory and trained new hires on the point of sale. I’ve since worked on both sides of a rollout, helping customers switch systems and building products they rely on.',
  where: 'Remote, from Mexico City. I keep US hours.',
  pricing: 'Project-based. Write to me about scope and rates.',
} as const;

const DETAILS: Readonly<Record<ServiceId, Omit<Service, 'slug' | 'name' | 'h1' | 'inquiry'>>> = {
  'retail-operations': {
    problem: 'We’re not sure what to stock.',
    topic: 'retail operations',
    serviceType: 'Retail operations consulting',
    title: 'Dispensary and retail operations consulting',
    description:
      'I help retailers decide what to stock, spot inventory problems and train new employees. I managed inventory at a dispensary first.',
    answer: 'I help retailers decide what to stock, spot inventory problems and train new employees.',
    deliverables: [
      'A buying report, built on your own sales',
      'A receiving process your team can follow',
      'Hands-on training for new hires',
    ],
    questions: [
      {
        question: 'How do we decide what to stock?',
        answer: [
          'As inventory manager at ShowGrow in Long Beach, I built Metabase dashboards to track sales, gross margin, inventory aging and shrink. I also built assortment spreadsheets that brought local demographics, competitor prices and our sales history together to help decide what to carry.',
        ],
        points: [
          { term: 'Sales', text: 'How are products selling compared with earlier periods?' },
          { term: 'Gross margin', text: 'Which products sell well but leave little margin?' },
          { term: 'Inventory aging', text: 'Which products have been sitting on the shelf the longest?' },
          { term: 'Shrink', text: 'Where do the physical counts differ from the records?' },
        ],
      },
      {
        question: 'Why don’t our counts match the system?',
        answer: [
          'I start where the product comes in. Then I follow it to the shelf and find the step where the count and the record part ways.',
          'At ShowGrow, I reviewed purchase orders for compliance, managed vendor payments and reported on inventory and shrink after regular audits. For Hall of Flowers, I coordinated product intake with Treez and the event team. ShowGrow was the exclusive on-site dispensary.',
        ],
      },
      {
        question: 'How do we train new employees?',
        answer: [
          'At ShowGrow, I taught every new employee how to use the point-of-sale system one-on-one. I also created online product courses and training guides. Years later, I built Operations Academy at Landrace Ops so dispensary teams could learn the work that goes into running a store.',
          'The academy covers the kinds of decisions I made at ShowGrow. In Retail Strategy, a buyer can weigh sales volume against gross margin when deciding what to stock. In Operational Analytics, a manager starts with a decision and designs a dashboard around it.',
        ],
        link: { href: '/work/landrace-ops/#demo', text: 'Try three Operations Academy lessons' },
      },
    ],
    credit: 'My own academy, and reports I worked on at Treez. The stores in the demos are invented.',
    proof: [
      { slug: 'landrace-ops', note: 'Take a lesson, then compare a store’s menu with its neighbors.' },
      { slug: 'winston-reports', note: 'I designed the assortment report, and engineers built it.' },
    ],
  },

  'internal-software-implementation': {
    problem: 'We type the same thing into three tools.',
    topic: 'internal software implementation',
    serviceType: 'Internal software implementation',
    title: 'Software setup: Rocketlane, Salesforce, Jira',
    description:
      'I help teams choose software, connect it to the tools they already use and train the people who run it. See a Rocketlane setup at work.',
    answer:
      'I help your team choose and set up the software it uses, connect it to the tools you already rely on and train the people who will run it.',
    deliverables: [
      'A workshop to map the work',
      'A first workflow, built together',
      'Training, so your team runs it',
    ],
    questions: [
      {
        question: 'How do we choose the right tool?',
        answer: [
          'Start with the work, then judge each tool against it. I chose Rocketlane for the implementation team at Treez, then tested that choice against its rivals. One template had to fit every kind of store, and it had to connect to Salesforce.',
          'We launched before the old tool’s contract ended. The team still uses Rocketlane.',
        ],
      },
      {
        question: 'How do we get our team to use it?',
        answer: [
          'At Williston Financial Group, I maintained the daily rollout schedule in Microsoft Project and created job aids and training videos for our team. That’s where I learned how much of a software rollout happens before someone first opens the software.',
          'With Rocketlane, I wrote the introduction and the FAQ before launch. After launch, I asked the team what wasn’t working and built the main requests.',
        ],
      },
      {
        question: 'What happens when an automation breaks?',
        answer: [
          'Often, nothing you can see. So I’d send one test record through every step before launch, and add a daily check that compares both systems.',
        ],
      },
    ],
    credit: 'My work at Treez, with invented data.',
    proof: [
      { slug: 'launch-automation', note: 'Find the one word that broke a connection.' },
      { slug: 'weedy', note: 'Answer five questions, and it makes seven updates.' },
    ],
  },

  'customer-implementation': {
    problem: 'Our customers signed. Now they need to go live.',
    topic: 'customer implementation',
    serviceType: 'Software implementation for customers',
    title: 'Software implementation consultant',
    description:
      'Implementation consultant for software companies. I take your customers from the first planning call to go-live: setup, testing, training and the schedule.',
    answer:
      'I help software companies get customers from the first planning call to a successful launch. I work with customers to configure the system, test their workflows and train their teams.',
    deliverables: [
      'A launch plan with dates every team can see',
      'A playbook of settings and checks',
      'Training for your implementers',
    ],
    questions: [
      {
        question: 'How do we keep a big rollout on schedule?',
        answer: [
          'Give every customer a date, a preview and a way to move the date if something blocks them.',
          'During one 11-week rollout at Treez, 152 of 154 single-store customers switched on the date in the final schedule, which we revised after an outage.',
        ],
      },
      {
        question: 'How many of our launches will really happen this year?',
        answer: [
          'Don’t count the promised dates alone. At Treez I forecast our launches from how often stores like each one had gone live before. For stores with a date, that came much closer than the promises did.',
          'It also missed launches from stores that had no date yet. It was one forecast in one year, so I don’t call the method proven.',
        ],
      },
      {
        question: 'How do we stop depending on one person?',
        answer: [
          'Write down what a launch needs. At Treez I started a sheet of default settings for each state. When I trained a migration specialist, I added a checklist and one rule: nobody signs off on their own work.',
        ],
        link: { href: '/work/migration-timeline/?open=launch-night#demo', text: 'Run a launch night from that checklist' },
      },
    ],
    story: [
      { company: 'Williston Financial Group', part: 'I learned it', text: 'I supported enterprise software rollouts with a daily schedule, job aids and training videos.' },
      { company: 'Weedmaps', part: 'I ran the launches', text: 'I onboarded dispensaries onto a new point of sale and trained their teams.' },
      { company: 'Treez', part: 'I ran the launches, then taught it', text: 'I took stores live as an implementation manager. Then I wrote the training for the people who came next.' },
    ],
    credit: 'My work at Treez. The rollout’s milestones are real. The forecast’s data is invented.',
    proof: [
      { slug: 'catalog-rollout', note: 'An outage interrupts the rollout. You make the call.' },
      { slug: 'go-live-forecast', note: 'Drag the forecast to the goal.' },
    ],
  },

  'data-migration': {
    problem: 'We’re switching systems, and our data is a mess.',
    topic: 'a data migration',
    serviceType: 'Data migration',
    title: 'Point-of-sale and catalog data migration',
    description:
      'Data migration consultant for point-of-sale and catalog data. I move products, prices, discounts and customers, and check the results before you switch.',
    answer:
      'I map the old data to the new system, work through duplicates and exceptions with your team, then check the results before you switch.',
    deliverables: [
      'Rules that map old categories to new ones',
      'A list of what needs your decision',
      'A check of the results before you switch',
    ],
    questions: [
      {
        question: 'How do we keep a wrong category from going live?',
        answer: [
          'Make the tool say when it isn’t sure. One store’s “Buds” means jars, and another’s means flower sold by the gram. The Catalog Migration Service I led at Treez flags the rows it can’t settle, and a specialist writes one rule that moves the whole group.',
          'I directed the AI agents that wrote the code, and platform engineers built the first infrastructure. The service is in production. No customer has migrated with it yet.',
        ],
      },
      {
        question: 'What happens to our discounts?',
        answer: [
          'I sort each one into three piles: works the same, needs a decision, or can’t move. One rule sits above the others. A discount never reaches more products, customers or stores than it did before, unless you say yes in writing.',
        ],
      },
      {
        question: 'Can the store keep selling while the data moves?',
        answer: [
          'In my Catalog migrations, yes. I copied every product first, then only what had changed. The customer could look around the new Catalog while the store kept selling. The switch itself happened at night, before the doors opened.',
        ],
      },
    ],
    story: [
      { company: 'Williston Financial Group', part: 'I helped', text: 'I built SQL reports and real-time dashboards, designed a system for classifying title rates and helped combine legacy systems across business units.' },
      { company: 'Weedmaps', part: 'I ran the migrations', text: 'I moved dispensaries onto a new point of sale, and their data with them.' },
      { company: 'Treez', part: 'I built the system', text: 'I personally migrated more than 240 customers to the new Catalog. A colleague wrote the first SQL query, and I extended it. For customers coming from other systems, my inventory template had 185 steps grouped into 25 cards.' },
    ],
    credit: 'My work at Treez. The template and handoff figures are real. The products and stores are invented.',
    proof: [
      { slug: 'migration-timeline', note: 'Trace a drink, fix a query, teach a rule.' },
      { slug: 'migration-rules', note: 'Teach it one rule. No customer has migrated with it yet.' },
      { slug: 'brand-cleanup', note: 'Merge duplicates, then add checked logos.' },
    ],
  },

  'product-management': {
    problem: 'Everyone pictures a different feature.',
    topic: 'product management',
    serviceType: 'Product management',
    title: 'Product management consulting',
    description:
      'I talk to customers, turn their problems into clickable prototypes, help your team decide what to build and stay through release.',
    answer:
      'I talk to customers, turn their problems into prototypes and help your team decide what to build. I stay involved through release to see what people use and what needs to change.',
    deliverables: [
      'Conversations with the people who do the work',
      'A prototype they can click',
      'Rules and words your engineers can build from',
    ],
    questions: [
      {
        question: 'How do we agree on a feature before we build it?',
        answer: [
          'Put something clickable in front of people. I describe the screen to an AI tool and get a page we can argue about. The layout rarely survives. The words and the rules often do.',
          'Some ideas should stop there. My first try at changing many prices was a table. A support engineer convinced us that a spreadsheet was better, so the table never shipped.',
        ],
      },
      {
        question: 'What happens after the feature ships?',
        answer: [
          'I stay until people use it. When I became product manager for Catalog at Treez, my main goal was to get stores onto the new system. I planned the rollout and personally ran every Catalog migration. In 11 months, the share of active stores using Catalog went from 13% to 90%.',
        ],
      },
    ],
    credit: 'My work at Treez. The rollout’s milestones are real. The other data is invented. Engineers built what shipped.',
    proof: [
      { slug: 'bulk-price-update', note: 'Change every price, then see what undo keeps.' },
      { slug: 'prompt-to-product', note: 'Compare my first versions with what shipped.' },
      { slug: 'catalog-rollout', note: 'Run the rollout that got stores onto Catalog.' },
    ],
  },

  development: {
    problem: 'One person spends hours on work that software could do.',
    topic: 'a custom tool or automation',
    serviceType: 'Custom software and automation',
    title: 'Custom software and automation',
    description:
      'I build custom tools, integrations and automations for operations teams. We test a working version together before it goes live.',
    answer:
      'I build custom software, integrations and automations. We test a working version together, try the cases most likely to break it and put it into production.',
    deliverables: [
      'A working version early, to try with your files',
      'A plan on screen before anything changes',
      'A clear stop when the tool isn’t sure',
    ],
    questions: [
      {
        question: 'How fast can a small tool be ready?',
        answer: [
          'At Treez, I took the Distributor Migration Service from request to production in nine days. I designed, built and shipped it on my own, with AI coding tools. An engineer reviewed it before launch.',
          'It loads one list of suppliers into many stores. Each store gets its own plan, and a person approves the plans before any supplier record changes.',
        ],
      },
      {
        question: 'What if it stops halfway?',
        answer: [
          'It should know where it was. The Distributor Migration Service saves its progress after every change and picks up from there, in the same browser. If somebody edits a planned supplier in the meantime, its store stops and shows both values.',
        ],
      },
      {
        question: 'Where does AI help, and where doesn’t it?',
        answer: [
          'I use AI to brainstorm, design and explore possibilities. When the outcome needs to be reliable and repeatable, I use logic, math and code to verify it.',
          'AI tools wrote much of the code in my projects, under my direction. I set the rules, test each version and decide what ships.',
          'In the recommendation prototype I designed at Treez, fixed rules decide what to suggest, and when to stay silent.',
        ],
      },
    ],
    credit: 'My work at Treez. AI tools wrote much of the code, under my direction. Platform engineers built the Catalog service’s first infrastructure. The demos use invented data.',
    proof: [
      { slug: 'distributor-migration', note: 'In production, with real customer migrations.' },
      { slug: 'migration-rules', note: 'In production. No customer has migrated with it yet.' },
      { slug: 'recommendation-prototype', note: 'A prototype. Turn its guardrails off.' },
    ],
  },
};

export const SERVICES: readonly Service[] = SERVICE_LIST.map(({ id, name }) => ({
  ...DETAILS[id],
  slug: id,
  name,
  h1: name,
  inquiry: id,
}));

export const ROCKETLANE: ServicePage = {
  slug: 'rocketlane-setup',
  name: 'Rocketlane setup',
  topic: 'Rocketlane setup',
  inquiry: 'internal-software-implementation',
  serviceType: 'Rocketlane implementation',
  title: 'Rocketlane consultant for onboarding teams',
  description:
    'Rocketlane consultant for onboarding teams. I set up templates, phases, forms, the customer portal, and links to Salesforce, Jira and Zapier.',
  h1: 'Rocketlane setup for implementation teams',
  answer: 'I set up Rocketlane so each launch date lives in one place and the other tools follow it.',
  deliverables: [
    'One project template for every customer',
    'Forms that ask only what applies',
    'A portal your customers can use',
  ],
  questions: [
    {
      question: 'What would the setup look like?',
      answer: [
        'At Treez, one template served every store. Salesforce supplied the case type, state and implementation manager, and those decided which tasks appeared. Only existing stores got the migration form. If they had loyalty points, it asked how to convert them.',
        'Stores could book a meeting without leaving the portal, and never saw our internal tasks. I also wrote an introduction, an FAQ and a handover document.',
      ],
    },
    {
      question: 'How do we stop retyping dates?',
      answer: [
        'Give each field one home. In my setup, Salesforce sat in the middle, and Rocketlane and Jira never talked to each other directly.',
        'I connected Rocketlane to Salesforce first, with help from Rocketlane’s team. Later I linked Salesforce, through Zapier, to the data team’s Jira board.',
      ],
    },
    {
      question: 'How do we move projects that are already running?',
      answer: [
        'Quietly, at first. For launches already under way, I added an option that built the project but invited only our own people. No customer got a surprise email.',
      ],
    },
    {
      question: 'What can go wrong when the tools are connected?',
      answer: [
        'Two tools can both work and still disagree. When my migration board opened, Jira sent “Done”, and Salesforce’s list didn’t have that word. Salesforce turned the updates down, and the board looked fine. Only the error emails told me.',
        'On a new setup, I’d agree on the list of words in both tools first, then send one test ticket through every status before launch.',
      ],
    },
  ],
  credit: 'My work at Treez, with invented data.',
  proof: [
    { slug: 'launch-automation', note: 'Find the one word that broke a connection.' },
    { slug: 'weedy', note: 'It could start a Rocketlane project.' },
  ],
};

export const CONSULTING_PAGES: readonly ServicePage[] = SERVICES.flatMap((service) =>
  service.slug === ROCKETLANE.inquiry ? [service, ROCKETLANE] : [service],
);

export function serviceBySlug(slug: string): ServicePage {
  const found = CONSULTING_PAGES.find((service) => service.slug === slug);
  if (!found) throw new Error(`no consulting service has the slug "${slug}"`);
  return found;
}

export const servicesFor = (slug: string): ServicePage[] =>
  CONSULTING_PAGES.filter(({ proof }) => proof.some((item) => item.slug === slug));

export const contactMessage = (service?: Pick<ServicePage, 'topic'>): string =>
  `Hi Chase, I found your consulting page at chasejepson.com. I'd like to talk with you about ${service ? service.topic : 'a project'}.`;
