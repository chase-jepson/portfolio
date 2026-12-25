import { useEffect, useRef } from 'preact/hooks';
import type { TopicSummary } from '../../lib/types.ts';
import { APP_LESSONS, APP_STORE_URL } from '../AppStoreLink.tsx';
import { BusIcon, ForkKnifeIcon, OpenIcon, PartyIcon, SlangIcon, WalkerIcon, type Icon } from '../app/app-icons.tsx';
import { CardFace } from '../app/CardFace.tsx';
import { ScreenHeader } from '../app/ScreenHeader.tsx';
import { focusQuietly } from '../focus.ts';

const TOPIC_ICON: Record<string, Icon> = {
  'cdmx-slang': SlangIcon,
  'survival-basics': WalkerIcon,
  'food-and-drink': ForkKnifeIcon,
  'getting-around': BusIcon,
  'social-and-nightlife': PartyIcon,
};

interface Props {
  topics: readonly TopicSummary[];
  learned: Readonly<Record<string, number>>;
  busyTopic: string | null;
  shouldFocus: boolean;
  onIntent: (slug: string) => void;
  onPick: (slug: string) => void;
}

export function TopicGrid({ topics, learned, busyTopic, shouldFocus, onIntent, onPick }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (shouldFocus) focusQuietly(heading.current);
  }, []);
  const [first] = topics;

  return (
    <>
      <ScreenHeader title="Lessons" heading={heading} />
      <ul class="card-grid">
        {topics.map(({ slug, title, itemCount }) => {
          const done = learned[slug] ?? 0;
          const invite = slug === first.slug ? 'Start here' : `${itemCount} words`;
          const subtitle = done > 0 ? `${done} of ${itemCount} words` : invite;
          return (
            <li key={slug}>
              <button
                type="button"
                class="grid-card"
                data-topic={slug}
                disabled={busyTopic !== null}
                onPointerEnter={() => onIntent(slug)}
                onFocus={() => onIntent(slug)}
                onClick={() => onPick(slug)}
              >
                <CardFace
                  icon={TOPIC_ICON[slug] ?? SlangIcon}
                  title={title}
                  subtitle={busyTopic === slug ? 'Loading…' : subtitle}
                  progress={done / itemCount}
                />
              </button>
            </li>
          );
        })}
        <li>
          <a class="grid-card" href={APP_STORE_URL} target="_blank" rel="noopener">
            <CardFace icon={OpenIcon} title="Get the app" subtitle={`It has ${APP_LESSONS}`} />
          </a>
        </li>
      </ul>
    </>
  );
}
