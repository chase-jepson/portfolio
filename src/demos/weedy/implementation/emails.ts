import type { Values } from '../engine/types';

export type EmailKind = 'intro' | 'kickoff' | 'implementation' | 'live' | 'support' | 'custom';

export interface Email {
  to: string;
  cc: readonly string[];
  bcc: string;
  subject: string;
  body: string;
}

const LETTERS: Record<EmailKind, { subject: string; lines: readonly string[] }> = {
  intro: {
    subject: 'Treez Implementation - Welcome {store}',
    lines: [
      'Welcome to Treez! I’m your implementation manager, and I’ll be with you until opening day.',
      'First, let’s book your kickoff call. Reply with two times that work this week.',
    ],
  },
  kickoff: {
    subject: 'Treez Implementation - {store} Kickoff Follow-up',
    lines: [
      'Thank you for a great kickoff call.',
      'Here is what happens next: we build your store system, you send us your hardware order, and your team starts its training.',
      'Our target for opening day is {projected_go_live}.',
    ],
  },
  implementation: {
    subject: 'Treez Implementation - {store} Instance Created {store_address}',
    lines: [
      'Your store system is ready: {store_address}.',
      'Please sign in today and check that your team can too. Next we load your products and set up your registers.',
    ],
  },
  live: {
    subject: '🎉 Congratulations {store}, you’re live on Treez!',
    lines: [
      'You did it! Your store is open, and the whole team here is cheering.',
      'I’ll check in with you this week. After that, support takes over.',
    ],
  },
  support: {
    subject: 'Meet your support team, {store}',
    lines: ['From today, our support team is your first call.', 'They know your store, and they are happy to help.'],
  },
  custom: { subject: '', lines: ['', ''] },
};

const CC_FIELDS: Record<string, string> = {
  'Customer success manager': 'customer_success_manager',
  Salesperson: 'salesperson',
  'IT contact': 'contact_it',
  'Inventory contact': 'contact_inventory',
  'Taxes contact': 'contact_taxes',
};
const EVERYONE = Object.keys(CC_FIELDS);

export const SCREEN_EMAILS: Readonly<Record<string, EmailKind>> = {
  email: 'custom',
  kickoff_email: 'kickoff',
  implementation_email: 'implementation',
  live_email: 'live',
  intro_email: 'intro',
};

export interface Draft {
  kind: EmailKind;
  record: Values;
  signer: string;
  date?: string;
  cc?: readonly string[];
}

export function writeEmail({ kind, record, signer, date = '', cc = EVERYONE }: Draft): Email {
  const { subject, lines } = LETTERS[kind];
  const words: Record<string, string> = {
    store: String(record.store),
    store_address: String(record.store_address ?? ''),
    projected_go_live: date,
  };
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (_, name: string) => words[name] ?? '');
  const firstName = String(record.contact_primary).split(' ')[0];
  const names = cc.map((role) => record[CC_FIELDS[role]!]).filter((name) => typeof name === 'string');
  const others = [...new Set(names as string[])].filter((name) => name !== record.contact_primary);
  return {
    to: String(record.contact_primary),
    cc: others,
    bcc: String(record.owner ?? ''),
    subject: fill(subject),
    body: [`Hi ${firstName},`, ...lines.map(fill), signer].join('\n\n'),
  };
}
