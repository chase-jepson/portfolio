import { EMPLOYER_MAKES, career } from '../data/career';
import { site } from '../data/site';

const ORIGIN = 'https://chasejepson.com';
const ABOUT_URL = `${ORIGIN}/about/`;
export const PERSON_ID = `${ABOUT_URL}#person`;

export type Node = Record<string, unknown>;

export const absoluteUrl = (path: string): string => new URL(path, ORIGIN).href;

export const personRef = { '@type': 'Person', '@id': PERSON_ID, name: site.name, url: ABOUT_URL } as const;

const KNOWS_ABOUT = [
  'Product management',
  'Software implementation',
  'Point-of-sale (POS) systems',
  'Cannabis retail',
  'Data migration',
  'Product catalog data',
  'Rocketlane',
  'Salesforce',
  'Zapier',
  'SQL',
  'AI-assisted software development',
] as const;

export const JOB_TITLE = 'Product Manager';

export function currentEmployer(roles: readonly { company: string; end: string }[] = career): string {
  const now = roles.find(({ end }) => end === 'present');
  if (!now) throw new Error('the career list has no role that ends in "present"');
  return now.company.replace(/ Inc\.$/, '');
}

const employer = (): Node => ({
  '@type': 'Organization',
  name: currentEmployer(),
  url: 'https://www.treez.io/',
  description: `${capitalized(EMPLOYER_MAKES)}.`,
});

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function person(): Node {
  return {
    ...personRef,
    description: site.role,
    jobTitle: JOB_TITLE,
    worksFor: employer(),
    alumniOf: { '@type': 'CollegeOrUniversity', name: career[0]!.company },
    homeLocation: {
      '@type': 'Place',
      name: 'Mexico City',
      address: { '@type': 'PostalAddress', addressLocality: 'Mexico City', addressCountry: 'MX' },
    },
    knowsAbout: [...KNOWS_ABOUT],
    sameAs: [site.linkedin, site.github],
  };
}

export const profilePage = (): Node => ({ '@type': 'ProfilePage', url: ABOUT_URL, mainEntity: person() });

export const webSite = (): Node => ({ '@type': 'WebSite', url: `${ORIGIN}/`, name: site.name, author: personRef });

export const webPage = ({ url, name }: { url: string; name: string }): Node => ({
  '@type': 'WebPage',
  url,
  name,
  author: personRef,
});

export const collectionPage = ({ url, name }: { url: string; name: string }): Node => ({
  '@type': 'CollectionPage',
  url,
  name,
  author: personRef,
});

interface Work {
  url: string;
  name: string;
  description: string;
  keywords: readonly string[];
  isAtEmployer?: boolean;
}

export const creativeWork = ({ url, name, description, keywords, isAtEmployer = false }: Work): Node => ({
  '@type': 'CreativeWork',
  url,
  name,
  description,
  keywords: keywords.join(', '),
  author: personRef,
  ...(isAtEmployer ? { sourceOrganization: employer() } : {}),
});

interface Offer {
  url: string;
  name: string;
  description: string;
  serviceType: string;
}

export const service = ({ url, name, description, serviceType }: Offer): Node => ({
  '@type': 'Service',
  '@id': `${url}#service`,
  url,
  name,
  description,
  serviceType,
  provider: personRef,
});

export const serviceList = ({ url, name, services }: { url: string; name: string; services: Offer[] }): Node => ({
  '@type': 'WebPage',
  url,
  name,
  author: personRef,
  mainEntity: {
    '@type': 'ItemList',
    itemListElement: services.map((offer, index) => ({ '@type': 'ListItem', position: index + 1, item: service(offer) })),
  },
});

export interface Crumb {
  name: string;
  path: string;
}

export const breadcrumbs = (crumbs: readonly Crumb[]): Node => ({
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Home', path: '/' }, ...crumbs].map(({ name, path }, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name,
    item: absoluteUrl(path),
  })),
});

export const toJsonLd = (node: Node): string =>
  JSON.stringify({ '@context': 'https://schema.org', ...node }).replaceAll('<', '\\u003c');
